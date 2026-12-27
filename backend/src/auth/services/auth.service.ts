import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, Language, Prisma, UserRole } from '@prisma/client';
import {
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import type { SignOptions } from 'jsonwebtoken';
import { AppConfig } from '../../config/configuration';
import { EmailService } from '../../email/email.service';
import { OwnerAlertsService } from '../../owner-alerts/owner-alerts.service';
import { LoginLockedException } from '../errors/login-locked.exception';
import { LoginAttemptsService } from './login-attempts.service';
import {
  EMAIL_VERIFICATION_PURPOSE,
  PASSWORD_RESET_PURPOSE,
} from '../constants/auth.constants';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { ForgotPasswordDto } from '../dto/forgot-password.dto';
import { LoginDto } from '../dto/login.dto';
import { RegisterDto } from '../dto/register.dto';
import { ResendVerificationDto } from '../dto/resend-verification.dto';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { VerifyEmailDto } from '../dto/verify-email.dto';
import {
  EmailVerificationPayload,
  JwtPayload,
  PasswordResetPayload,
  RefreshTokenPayload,
} from '../interfaces/jwt-payload.interface';
import { AuthRepository } from '../repositories/auth.repository';
import { CurrentUserResponse } from '../types/current-user-response.type';
import { TokenPair } from '../types/token-pair.type';
import { PasswordUtil } from '../utils/password.util';
import {
  hashRefreshToken,
  matchesRefreshTokenHash,
} from '../utils/refresh-token-hash';

/** Prisma error code raised when a unique constraint is violated. */
const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

/**
 * The single response used for every failed credential check — unknown email,
 * wrong password, or a soft-deleted account — so none of them can be told
 * apart (docs/04-api/authentication.md §6).
 */
const INVALID_CREDENTIALS_MESSAGE = 'Неправильна електронна адреса або пароль.';

/**
 * The single response for every failed verification attempt — invalid,
 * expired, malformed, wrong-purpose, unknown user, or an account not awaiting
 * verification — so no failure mode is distinguishable from another
 * (docs/04-api/authentication.md §5).
 */
const INVALID_VERIFICATION_TOKEN_MESSAGE =
  'Недійсний або протермінований токен підтвердження.';

/**
 * The single response for every failed password reset — invalid, expired,
 * malformed, wrong-purpose, fingerprint-mismatched, replayed, unknown user, or
 * inactive account (docs/04-api/authentication.md §10).
 */
const INVALID_RESET_TOKEN_MESSAGE =
  'Недійсний або протермінований токен відновлення.';
const INCORRECT_CURRENT_PASSWORD_MESSAGE = 'Поточний пароль неправильний.';
const PASSWORD_MUST_DIFFER_MESSAGE =
  'Новий пароль має відрізнятися від поточного.';

/**
 * Authentication use cases (docs/06-backend/authentication.md §2).
 *
 * Registration, email verification, login, token refresh, logout, password
 * change and reset, and account deletion.
 */
@Injectable()
export class AuthService implements OnModuleInit {
  /**
   * A throwaway hash verified when no usable account matches the submitted
   * email. It makes a failed lookup cost the same Argon2 work as a real
   * password check, so response time cannot be used to probe which emails are
   * registered.
   */
  private decoyPasswordHash!: string;

  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly passwordUtil: PasswordUtil,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<AppConfig, true>,
    private readonly emailService: EmailService,
    private readonly ownerAlerts: OwnerAlertsService,
    private readonly loginAttempts: LoginAttemptsService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.decoyPasswordHash = await this.passwordUtil.hashPassword(
      randomBytes(32).toString('hex'),
    );
  }

  /**
   * Registers a new account and the records it owns
   * (docs/01-prd/authentication.md §3, docs/04-api/authentication.md §4).
   *
   * The account is created in a Pending Verification state and the
   * verification email goes out from here (sendVerificationEmailSafely).
   */
  async register(dto: RegisterDto): Promise<void> {
    await this.assertCredentialsAvailable(dto.email, dto.username);

    const passwordHash = await this.passwordUtil.hashPassword(dto.password);

    let createdUser: { id: string };

    try {
      createdUser = await this.authRepository.createUserWithRelations({
        email: dto.email,
        passwordHash,
        username: dto.username,
        // Registration does not collect a display name, so it starts as the
        // username (docs/02-domain/profile.md §5).
        displayName: dto.username,
        // The interface is Ukrainian-only, so an omitted preference defaults
        // to Ukrainian rather than English.
        language: dto.preferredLanguage ?? Language.UKRAINIAN,
        role: dto.role,
      });
    } catch (error) {
      // Two concurrent registrations can both pass the checks above and race to
      // insert; the database constraint is the authoritative guard.
      throw this.toRegistrationError(error);
    }

    // The verification email is dispatched only after the registration has
    // committed, and a delivery failure never rolls it back — the resend
    // endpoint is the documented recovery path
    // (docs/06-backend/authentication.md §8).
    await this.sendVerificationEmailSafely(createdUser.id, dto.email);

    // Likewise a courtesy, to a different recipient: whoever runs the
    // platform, so they learn about a new account without going to look
    // (src/owner-alerts). It cannot throw, and is awaited rather than left
    // floating so a serverless-style instance cannot be stopped mid-send.
    await this.ownerAlerts.announceRegistration(
      dto.username,
      dto.role ?? UserRole.USER,
    );
  }

  /**
   * Activates the account identified by a valid verification token
   * (docs/04-api/authentication.md §5) and signs the reader straight into it.
   * Every failure returns the same generic 400 so no failure mode is
   * distinguishable from another.
   *
   * Issuing a session here is not a new trust decision: the verification
   * token is already a single-use, short-lived proof of control over the
   * mailbox — the same standard the password-reset flow relies on to let a
   * reader set a new password without re-entering the old one. Skipping the
   * extra login step just acts on that proof immediately instead of asking
   * for it twice.
   */
  async verifyEmail(dto: VerifyEmailDto): Promise<TokenPair> {
    const payload = await this.verifyEmailVerificationToken(dto.token);

    if (!payload) {
      throw new BadRequestException(INVALID_VERIFICATION_TOKEN_MESSAGE);
    }

    const activated = await this.authRepository.activateAccountIfPending(
      payload.sub,
    );

    if (!activated) {
      throw new BadRequestException(INVALID_VERIFICATION_TOKEN_MESSAGE);
    }

    // Re-fetched rather than carried on the token: EmailVerificationPayload
    // deliberately omits email and role (see the interface's docstring), so
    // issuing a session needs a fresh read of the row it just activated.
    const account = await this.authRepository.findAccountForAuthorization(
      payload.sub,
    );

    if (!account) {
      throw new BadRequestException(INVALID_VERIFICATION_TOKEN_MESSAGE);
    }

    const tokens = await this.issueTokens({
      id: account.id,
      email: account.email,
      role: account.role,
    });

    await this.authRepository.recordSuccessfulLogin(account.id);

    // The half of the funnel an email provider can silently swallow: a letter
    // in a spam folder looks exactly like somebody losing interest.
    await this.ownerAlerts.announceVerification(account.id);

    return tokens;
  }

  /**
   * Issues a fresh verification token and re-sends the email
   * (docs/04-api/authentication.md §5).
   *
   * Always resolves so the endpoint answers 202 regardless of whether the
   * email exists, is pending, or is already verified — it cannot be used to
   * discover which addresses are registered. An email is actually sent only
   * for accounts still awaiting verification.
   */
  async resendVerification(dto: ResendVerificationDto): Promise<void> {
    const user = await this.authRepository.findUserStatusByEmail(dto.email);

    if (!user || user.accountStatus !== AccountStatus.PENDING_VERIFICATION) {
      return;
    }

    await this.sendVerificationEmailSafely(user.id, user.email);
  }

  /**
   * Authenticates a user and issues a token pair
   * (docs/04-api/authentication.md §6).
   *
   * An unknown email, a wrong password, and a soft-deleted account all produce
   * the same 401 and all perform one Argon2 verification, so neither the
   * response nor its timing reveals whether an account exists.
   */
  async login(dto: LoginDto, address: string): Promise<TokenPair> {
    // Asked before any hashing: a locked pair costs the server nothing.
    const wait = this.loginAttempts.retryAfter(dto.email, address);
    if (wait > 0) {
      throw new LoginLockedException(wait);
    }

    const user = await this.authRepository.findUserForAuthentication(dto.email);

    // A deleted account must be indistinguishable from one that never existed,
    // so it is discarded before the password is checked rather than after.
    const candidate =
      user && user.accountStatus !== AccountStatus.DELETED ? user : null;

    const passwordMatches = await this.passwordUtil.verifyPassword(
      candidate?.passwordHash ?? this.decoyPasswordHash,
      dto.password,
    );

    if (!candidate || !passwordMatches) {
      // An email with no account counts the same as a wrong password, so the
      // lock cannot be used to learn which addresses are registered.
      this.loginAttempts.recordFailure(dto.email, address);
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    // The right password, even on an account that cannot sign in yet, is the
    // owner: the count on this account goes.
    this.loginAttempts.forget(dto.email);
    this.assertAccountCanLogIn(candidate.accountStatus);

    const tokens = await this.issueTokens({
      id: candidate.id,
      email: candidate.email,
      role: candidate.role,
    });

    await this.authRepository.recordSuccessfulLogin(candidate.id);

    return tokens;
  }

  /**
   * Exchanges a valid refresh token for a new token pair
   * (docs/04-api/authentication.md §8).
   *
   * Rotation is enforced through an atomic compare-and-swap on the session
   * row: exactly one caller can rotate a given token. Presenting a token whose
   * session is already revoked — whether by earlier rotation, logout, or a
   * concurrent request — is treated as evidence of theft, and every active
   * session the user holds is revoked.
   *
   * Every failure path returns the same bare 401 so the endpoint reveals
   * nothing about why a token was rejected.
   */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const payload = await this.verifyRefreshToken(refreshToken);

    if (!payload) {
      throw new UnauthorizedException();
    }

    const session = await this.authRepository.findRefreshTokenById(payload.jti);

    if (!session || session.userId !== payload.sub) {
      throw new UnauthorizedException();
    }

    // The stored hash must match the presented token — a database leak
    // alone can never produce a usable refresh token
    // (docs/06-backend/security.md §5).
    const tokenMatchesStoredHash = await this.matchesStoredToken(
      session.tokenHash,
      refreshToken,
    );

    if (!tokenMatchesStoredHash || session.expiresAt <= new Date()) {
      throw new UnauthorizedException();
    }

    const rotatedByThisCall =
      await this.authRepository.revokeRefreshTokenIfActive(session.id);

    if (!rotatedByThisCall) {
      // Reuse detection (docs/04-api/authentication.md §8): the token was
      // already spent, so someone is replaying it. Kill every active session.
      await this.authRepository.revokeAllRefreshTokensForUser(session.userId);
      throw new UnauthorizedException();
    }

    const account = await this.authRepository.findAccountForAuthorization(
      payload.sub,
    );

    if (!account || account.accountStatus !== AccountStatus.ACTIVE) {
      throw new UnauthorizedException();
    }

    return this.issueTokens(account);
  }

  /**
   * Invalidates the presented refresh token (docs/04-api/authentication.md §7).
   *
   * Idempotent by design: an unknown, malformed, expired, or already-revoked
   * token is silently ignored, so logout always succeeds and can never be used
   * to probe token validity. Access tokens are untouched and expire naturally.
   */
  async logout(refreshToken: string): Promise<void> {
    const payload = await this.verifyRefreshToken(refreshToken);

    if (!payload) {
      return;
    }

    const session = await this.authRepository.findRefreshTokenById(payload.jti);

    if (!session || session.userId !== payload.sub) {
      return;
    }

    const tokenMatchesStoredHash = await this.matchesStoredToken(
      session.tokenHash,
      refreshToken,
    );

    if (!tokenMatchesStoredHash) {
      return;
    }

    await this.authRepository.revokeRefreshTokenIfActive(session.id);
  }

  /**
   * Returns the authenticated user's session summary
   * (docs/04-api/authentication.md §11).
   *
   * The record is read fresh from the database rather than reconstructed from
   * token claims, so the caller always sees current data. JwtStrategy has
   * already confirmed the account exists and is Active; the null check here
   * covers the narrow window in which the account is removed between the
   * guard's read and this one, and fails the same way.
   */
  async getCurrentUser(userId: string): Promise<CurrentUserResponse> {
    const user = await this.authRepository.findCurrentUser(userId);

    if (!user) {
      throw new UnauthorizedException();
    }

    return user;
  }

  /**
   * Self-service password change (docs/04-api/users.md §6). The current
   * password re-authenticates the request (decision A9); it must verify
   * against the stored hash and the new password must differ (decisions A3a/
   * A3b). On success the change and the revocation of every refresh session
   * commit in one transaction (decisions A2/A10), so other devices are logged
   * out; the caller's access token expires naturally. Reached only for an
   * Active account (JwtAuthGuard's strategy re-checks status every request).
   */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.authRepository.findUserCredentialsById(userId);
    if (!user || user.accountStatus !== AccountStatus.ACTIVE) {
      throw new UnauthorizedException();
    }

    const currentValid = await this.passwordUtil.verifyPassword(
      user.passwordHash,
      dto.currentPassword,
    );
    if (!currentValid) {
      throw new BadRequestException(INCORRECT_CURRENT_PASSWORD_MESSAGE);
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(PASSWORD_MUST_DIFFER_MESSAGE);
    }

    const newPasswordHash = await this.passwordUtil.hashPassword(
      dto.newPassword,
    );
    const changed = await this.authRepository.changePasswordAndRevokeSessions(
      userId,
      user.passwordHash,
      newPasswordHash,
    );
    // The compare-and-swap only fails if the account left Active or its hash
    // changed concurrently — both are answered as unauthorized.
    if (!changed) {
      throw new UnauthorizedException();
    }
  }

  /**
   * Self-service account deletion (docs/04-api/users.md §7). The account
   * becomes Deleted and is anonymised in one transaction (decision 47): the
   * learning history stays, attached to nothing that names the person, and
   * the email and username are free again. The caller's access token
   * stops working on its next request (the strategy rejects non-Active
   * accounts). Reached only for an Active account.
   */
  async deleteAccount(userId: string): Promise<void> {
    const deleted = await this.authRepository.deleteAndAnonymiseAccount(userId);
    if (!deleted) {
      throw new UnauthorizedException();
    }
  }

  /**
   * Applies the documented per-status login rules
   * (docs/04-api/authentication.md §6). Only Active accounts continue.
   */
  private assertAccountCanLogIn(status: AccountStatus): void {
    switch (status) {
      case AccountStatus.ACTIVE:
        return;
      case AccountStatus.PENDING_VERIFICATION:
        throw new ForbiddenException('Електронну адресу не підтверджено.');
      case AccountStatus.SUSPENDED:
        throw new ForbiddenException('Акаунт призупинено.');
      case AccountStatus.DELETED:
        // Already discarded in login(); kept so the switch stays exhaustive.
        throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }
  }

  /**
   * Compares a refresh token with its stored hash. Sessions opened before
   * SHA-256 replaced Argon2 here still carry an Argon2 hash; they are honoured
   * and move to the new one at their next refresh, so nobody is signed out.
   * The branch can go once every such session has expired (JWT_REFRESH_EXPIRES_IN
   * after the release).
   */
  private async matchesStoredToken(
    storedHash: string,
    refreshToken: string,
  ): Promise<boolean> {
    if (storedHash.startsWith('$argon2')) {
      return this.passwordUtil.verifyPassword(storedHash, refreshToken);
    }
    return matchesRefreshTokenHash(storedHash, refreshToken);
  }

  /**
   * Signs the access and refresh tokens and persists the refresh session.
   *
   * The refresh token is signed with its own secret and lifetime so a leaked
   * access secret can never mint refresh tokens
   * (docs/06-backend/authentication.md §7). It additionally carries a `jti`
   * identifying its session row; access tokens never do. Only a hash
   * of the refresh token is stored (docs/06-backend/security.md §5).
   */
  private async issueTokens(user: {
    id: string;
    email: string;
    role: UserRole;
  }): Promise<TokenPair> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    const jwt = this.configService.get('jwt', { infer: true });
    const sessionId = randomUUID();
    const refreshPayload: RefreshTokenPayload = { ...payload, jti: sessionId };

    const [accessToken, refreshToken] = await Promise.all([
      // Access token uses the secret and lifetime registered on JwtModule.
      this.jwtService.signAsync(payload),
      this.jwtService.signAsync(refreshPayload, {
        secret: jwt.refreshSecret,
        expiresIn: jwt.refreshExpiresIn as SignOptions['expiresIn'],
      }),
    ]);

    // The session row mirrors the token's own exp claim so the database and
    // the JWT can never disagree about the expiration time. The cookie that
    // carries the token to the browser is given the same moment, so all three
    // expire together (src/auth/session-cookie.ts).
    const { exp } = this.jwtService.decode<{ exp: number }>(refreshToken);
    const refreshExpiresAt = new Date(exp * 1000);
    const tokenHash = hashRefreshToken(refreshToken);

    await this.authRepository.createRefreshTokenSession({
      id: sessionId,
      userId: user.id,
      tokenHash,
      expiresAt: refreshExpiresAt,
    });

    return { accessToken, refreshToken, refreshExpiresAt };
  }

  /**
   * Starts the password recovery flow (docs/04-api/authentication.md §9).
   *
   * Always resolves so the endpoint answers 202 identically whether the email
   * is unknown, pending verification, suspended, or deleted — it reveals
   * nothing about accounts. A reset email is actually sent only for Active
   * accounts.
   */
  async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
    const user = await this.authRepository.findUserForAuthentication(dto.email);

    // A demo account's address is published in the README; a reset link for
    // it would hand the account to whoever reads that mailbox. Silent, like an
    // unknown address, so the response says nothing either way.
    if (!user || user.accountStatus !== AccountStatus.ACTIVE || user.isDemo) {
      return;
    }

    await this.sendPasswordResetEmailSafely(
      user.id,
      user.email,
      user.passwordHash,
    );
  }

  /**
   * Sets a new password using a valid reset token
   * (docs/04-api/authentication.md §10).
   *
   * The token's `pwd` fingerprint must still match the account's current
   * password hash, and the swap itself is an atomic compare-and-swap on that
   * hash — so a token is spent the instant any reset succeeds, concurrent
   * resets cannot both win, and every previously issued token dies with the
   * old hash. All refresh sessions are then revoked
   * (docs/06-backend/security.md §5, docs/06-backend/authentication.md §9).
   */
  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const payload = await this.verifyPasswordResetToken(dto.token);

    if (!payload) {
      throw new BadRequestException(INVALID_RESET_TOKEN_MESSAGE);
    }

    const user = await this.authRepository.findUserCredentialsById(payload.sub);

    if (!user || user.accountStatus !== AccountStatus.ACTIVE || user.isDemo) {
      throw new BadRequestException(INVALID_RESET_TOKEN_MESSAGE);
    }

    const expectedFingerprint = this.passwordFingerprint(user.passwordHash);

    if (!this.fingerprintsMatch(payload.pwd, expectedFingerprint)) {
      throw new BadRequestException(INVALID_RESET_TOKEN_MESSAGE);
    }

    const newPasswordHash = await this.passwordUtil.hashPassword(
      dto.newPassword,
    );

    const updated = await this.authRepository.updatePasswordIfUnchanged(
      user.id,
      user.passwordHash,
      newPasswordHash,
    );

    if (!updated) {
      throw new BadRequestException(INVALID_RESET_TOKEN_MESSAGE);
    }

    // Documented consequence: previous sessions are invalidated. Access tokens
    // are untouched and expire naturally; no new tokens are issued here.
    await this.authRepository.revokeAllRefreshTokensForUser(user.id);
    // A new password is the owner taking the account back: whatever lock the
    // old one was under no longer applies.
    this.loginAttempts.forget(user.email);
  }

  /**
   * Builds the verification link, signs the token, and dispatches the email.
   * Failures are logged (without the token) and swallowed: neither
   * registration nor resend may fail because delivery did
   * (docs/06-backend/authentication.md §8).
   */
  private async sendVerificationEmailSafely(
    userId: string,
    email: string,
  ): Promise<void> {
    try {
      const { secret, expiresIn } = this.configService.get(
        'emailVerification',
        {
          infer: true,
        },
      );
      const frontendUrl = this.configService.get('frontendUrl', {
        infer: true,
      });

      const payload: EmailVerificationPayload = {
        sub: userId,
        purpose: EMAIL_VERIFICATION_PURPOSE,
      };

      const token = await this.jwtService.signAsync(payload, {
        secret,
        expiresIn: expiresIn as SignOptions['expiresIn'],
      });

      const verificationUrl = `${frontendUrl}/verify-email?token=${token}`;

      await this.emailService.sendVerificationEmail(email, verificationUrl);
    } catch (error) {
      // Never include the token or link here (docs/06-backend/security.md §13).
      this.logger.error(
        `Failed to send verification email to user ${userId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  /**
   * A short one-way HMAC fingerprint of a password hash, keyed with the reset
   * secret. Embedded in reset tokens so they bind to the password they were
   * issued against; it reveals nothing about the hash and cannot be computed
   * without the secret.
   */
  private passwordFingerprint(passwordHash: string): string {
    const { secret } = this.configService.get('passwordReset', {
      infer: true,
    });

    return createHmac('sha256', secret)
      .update(passwordHash)
      .digest('hex')
      .slice(0, 16);
  }

  /** Constant-time fingerprint comparison. */
  private fingerprintsMatch(presented: string, expected: string): boolean {
    const presentedBuffer = Buffer.from(presented);
    const expectedBuffer = Buffer.from(expected);

    return (
      presentedBuffer.length === expectedBuffer.length &&
      timingSafeEqual(presentedBuffer, expectedBuffer)
    );
  }

  /**
   * Builds the reset link, signs the token, and dispatches the email.
   * Failures are logged (without the token) and swallowed so the endpoint's
   * response never varies (docs/04-api/authentication.md §9).
   */
  private async sendPasswordResetEmailSafely(
    userId: string,
    email: string,
    currentPasswordHash: string,
  ): Promise<void> {
    try {
      const { secret, expiresIn } = this.configService.get('passwordReset', {
        infer: true,
      });
      const frontendUrl = this.configService.get('frontendUrl', {
        infer: true,
      });

      const payload: PasswordResetPayload = {
        sub: userId,
        purpose: PASSWORD_RESET_PURPOSE,
        pwd: this.passwordFingerprint(currentPasswordHash),
      };

      const token = await this.jwtService.signAsync(payload, {
        secret,
        expiresIn: expiresIn as SignOptions['expiresIn'],
      });

      const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

      await this.emailService.sendPasswordResetEmail(email, resetUrl);
    } catch (error) {
      // Never include the token or link here (docs/06-backend/security.md §13).
      this.logger.error(
        `Failed to send password reset email to user ${userId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  /**
   * Verifies a password reset token's signature, expiry, and claim shape
   * against the dedicated reset secret. Returns null on any failure so the
   * caller answers with the single generic error.
   */
  private async verifyPasswordResetToken(
    token: string,
  ): Promise<PasswordResetPayload | null> {
    const { secret } = this.configService.get('passwordReset', {
      infer: true,
    });

    try {
      const payload = await this.jwtService.verifyAsync<PasswordResetPayload>(
        token,
        { secret },
      );

      return payload.sub &&
        payload.purpose === PASSWORD_RESET_PURPOSE &&
        typeof payload.pwd === 'string'
        ? payload
        : null;
    } catch {
      return null;
    }
  }

  /**
   * Verifies an email verification token's signature, expiry, and purpose
   * claim against the dedicated verification secret. Returns null on any
   * failure so the caller answers with the single generic error.
   */
  private async verifyEmailVerificationToken(
    token: string,
  ): Promise<EmailVerificationPayload | null> {
    const { secret } = this.configService.get('emailVerification', {
      infer: true,
    });

    try {
      const payload =
        await this.jwtService.verifyAsync<EmailVerificationPayload>(token, {
          secret,
        });

      return payload.sub && payload.purpose === EMAIL_VERIFICATION_PURPOSE
        ? payload
        : null;
    } catch {
      return null;
    }
  }

  /**
   * Verifies a presented refresh token's signature, expiry, and claim shape
   * against the refresh secret. Returns null instead of throwing so callers
   * decide the failure mode — refresh answers 401, logout stays idempotent.
   */
  private async verifyRefreshToken(
    token: string,
  ): Promise<RefreshTokenPayload | null> {
    const jwt = this.configService.get('jwt', { infer: true });

    try {
      const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        token,
        { secret: jwt.refreshSecret },
      );

      return payload.sub && payload.jti ? payload : null;
    } catch {
      return null;
    }
  }

  /**
   * Rejects an email or username that is already taken
   * (docs/01-prd/authentication.md §8-9). Both are checked before hashing so a
   * doomed request never pays the Argon2 cost.
   */
  private async assertCredentialsAvailable(
    email: string,
    username: string,
  ): Promise<void> {
    const [existingUser, existingProfile] = await Promise.all([
      this.authRepository.findUserByEmail(email),
      this.authRepository.findProfileByUsername(username),
    ]);

    if (existingUser) {
      throw new ConflictException('Ця електронна адреса вже зареєстрована.');
    }

    if (existingProfile) {
      throw new ConflictException('Таке імʼя користувача вже існує.');
    }
  }

  /**
   * Maps a unique constraint violation onto the documented 409 response
   * (docs/04-api/authentication.md §16). Any other error is returned unchanged
   * so the global exception filter reports it as a generic 500 — a hashing or
   * database failure must never be described to the caller
   * (docs/06-backend/security.md §15).
   */
  private toRegistrationError(error: unknown): Error {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== UNIQUE_CONSTRAINT_VIOLATION
    ) {
      return error instanceof Error
        ? error
        : new Error('Не вдалося зареєструватися.');
    }

    const target = Array.isArray(error.meta?.target)
      ? (error.meta.target as string[])
      : [];

    if (target.includes('username')) {
      return new ConflictException('Таке імʼя користувача вже існує.');
    }

    if (target.includes('email')) {
      return new ConflictException('Ця електронна адреса вже зареєстрована.');
    }

    return new ConflictException('Такий акаунт уже існує.');
  }
}
