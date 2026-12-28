import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { AppConfig } from '../config/configuration';
import {
  assignmentDueSoonEmail,
  assignmentIssuedEmail,
  EmailMessage,
  mistakesWaitingEmail,
  passwordResetEmail,
  verificationEmail,
} from './email-messages';
import {
  AssignmentEmailContext,
  EmailService,
  MistakesEmailContext,
} from './email.service';

/**
 * Sends real email through Resend (docs/06-backend/authentication.md §15).
 * EmailModule only constructs this service when `RESEND_API_KEY` is
 * configured — env.validation.ts additionally requires `EMAIL_FROM` whenever
 * `RESEND_API_KEY` is set, so `from` is always defined here.
 *
 * A delivery failure is thrown, never swallowed here: the caller
 * (AuthService's `sendVerificationEmailSafely` / `sendPasswordResetEmailSafely`)
 * already catches and logs it without the token/link
 * (docs/06-backend/security.md §13), so registration and resend still succeed
 * even when Resend itself is unreachable or misconfigured.
 */
@Injectable()
export class ResendEmailService extends EmailService {
  private readonly logger = new Logger(ResendEmailService.name);
  private readonly resend: Resend;
  private readonly from: string;

  constructor(configService: ConfigService<AppConfig, true>) {
    super();
    const { resendApiKey, from } = configService.get('email', {
      infer: true,
    });
    this.resend = new Resend(resendApiKey);
    this.from = from as string;
  }

  async sendVerificationEmail(
    recipient: string,
    verificationUrl: string,
  ): Promise<void> {
    await this.send(recipient, verificationEmail(verificationUrl));
  }

  async sendPasswordResetEmail(
    recipient: string,
    resetUrl: string,
  ): Promise<void> {
    await this.send(recipient, passwordResetEmail(resetUrl));
  }

  async sendAssignmentIssuedEmail(
    recipient: string,
    assignment: AssignmentEmailContext,
  ): Promise<void> {
    await this.send(recipient, assignmentIssuedEmail(assignment));
  }

  async sendAssignmentDueSoonEmail(
    recipient: string,
    assignment: AssignmentEmailContext,
  ): Promise<void> {
    await this.send(recipient, assignmentDueSoonEmail(assignment));
  }

  async sendMistakesWaitingEmail(
    recipient: string,
    context: MistakesEmailContext,
  ): Promise<void> {
    await this.send(recipient, mistakesWaitingEmail(context), {
      // Mail clients show their own «unsubscribe» beside the sender from this.
      'List-Unsubscribe': `<${context.unsubscribeUrl}>`,
    });
  }

  private async send(
    to: string,
    message: EmailMessage,
    headers?: Record<string, string>,
  ): Promise<void> {
    const { error } = await this.resend.emails.send({
      from: this.from,
      to,
      ...message,
      ...(headers ? { headers } : {}),
    });

    if (error) {
      // The error object never carries the token/link — only Resend's own
      // failure reason (invalid sender, rate limit, etc).
      this.logger.error(`Resend delivery failed: ${error.name}`);
      throw new Error(`Resend delivery failed: ${error.message}`);
    }
  }
}
