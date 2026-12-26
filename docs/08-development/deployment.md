# Deployment

**Document Version:** 1.0  
**Status:** Draft  
**Last Updated:** July 2026

---

# 1. Purpose

This document defines the deployment strategy for the Quiz Platform.

The deployment process should be automated, repeatable, secure, and consistent across all environments.

---

# 2. Deployment Goals

The deployment process should:

- be reliable;
- minimize downtime;
- support rapid releases;
- enable easy rollback;
- remain environment-independent.

Deployment should require minimal manual intervention.

---

# 3. Environments

The application supports multiple environments.

## Development

Used for local development.

Characteristics:

- local database;
- debugging enabled;
- development configuration.

---

## Staging

Used for testing before production.

Characteristics:

- production-like environment;
- test database;
- feature verification.

---

## Production

Used by end users.

Characteristics:

- optimized build;
- HTTPS enabled;
- monitoring enabled;
- automated backups.

---

# 4. Application Components

The deployed application consists of:

- Frontend
- Backend
- PostgreSQL Database

Each component should be independently deployable.

---

# 5. Build Process

Deployment should perform the following steps:

1. Install dependencies.
2. Run linting.
3. Execute automated tests.
4. Build the application.
5. Apply database migrations.
6. Deploy the new version.
7. Verify application health.

Deployment should stop immediately if any critical step fails.

---

# 6. Environment Variables

Environment-specific configuration should be stored outside the codebase.

Examples include:

- Database URL
- JWT Secret
- Email credentials
- API keys
- Frontend API URL

Secrets must never be committed to version control.

---

# 7. Database Migrations

Database schema changes should be managed using Prisma Migrations.

Deployment sequence:

1. Backup database.
2. Apply migrations.
3. Verify schema.
4. Start application.

Migrations should be version-controlled.

---

# 8. Static Assets

Frontend assets should be optimized during the build process.

Optimizations include:

- code splitting;
- asset hashing;
- compression;
- cache-friendly filenames.

Static assets should be served efficiently.

---

# 9. HTTPS

Production deployments must use HTTPS.

All traffic should be encrypted.

HTTP requests should redirect to HTTPS.

---

# 10. Logging

Production deployments should provide centralized logging.

Logs should include:

- application startup;
- incoming requests;
- errors;
- deployment events.

Sensitive information must never be logged.

---

# 11. Monitoring

Production monitoring should include:

- application availability;
- response times;
- error rates;
- resource usage.

Monitoring should support early detection of issues.

---

# 12. Health Checks

The backend should expose a health endpoint.

Example:

```text
GET /health
```

The endpoint should verify:

- application status;
- database connectivity.

Health checks support automated deployment verification.

`GET /ping` answers from the process alone, without the database. It is the one
to poll: the host's health check and the uptime monitor call it (§17.4).

---

# 13. Backup Strategy

Production databases should be backed up automatically.

In production this is Neon: point-in-time restore within the plan's history
window, and a branch taken by hand before every release that migrates or
seeds (§17.6).

Backups should:

- run on a regular schedule;
- be securely stored;
- be periodically tested for recovery.

---

# 14. Rollback Strategy

Deployment failures should support rollback.

Rollback should restore:

- previous application version;
- previous database state when necessary.

Rollback procedures should be documented and tested.

For the actual target: roll the API back to the previous deploy on Render, and
restore the database from the branch taken before the release (§17.6).

---

# 15. Security

Deployment should enforce:

- HTTPS;
- secure environment variables;
- least-privilege access;
- dependency verification.

Only authorized personnel should have deployment access.

---

# 16. CI/CD

The deployment pipeline should support continuous integration and deployment.

Recommended pipeline:

1. Code Push
2. Lint
3. Tests
4. Build
5. Deploy
6. Health Check

Manual deployments should be minimized.

In this repository the pipeline is `.github/workflows/ci.yml`, run by GitHub
Actions on every push to `main` and every pull request. It has two jobs:

- **backend** — lint, Prettier, the NMT content audit and the content linter,
  the production build, unit tests, then against a throwaway PostgreSQL 16:
  migrations, a full seed (which also validates every topic file) and the
  end-to-end suite;
- **frontend** — lint, Prettier, the component tests (Vitest and Testing
  Library over jsdom, with the API mocked at the network boundary by MSW), and
  `tsc -b && vite build`.

Render and Vercel deploy `main` independently of it, the moment it changes. CI
does not gate those deploys by itself: the protection is to merge only through
a pull request whose checks are green. `main` has a ruleset (GitHub → Settings
→ Rules → Rulesets) that requires a pull request and both CI checks, and blocks
force pushes and deletion.

A second workflow, `.github/workflows/hourly.yml`, is not a check: it runs on a
schedule and calls the production API (§17.7).

---

# 17. Target Deployment (Render + Vercel + Neon)

Sections 1–16 describe deployment in principle. This section describes the
actual target and the configuration committed for it.

| Component | Host | Configuration |
| --- | --- | --- |
| API | Render (Docker) | `backend/render.yaml` |
| Database | Neon PostgreSQL | project `L&S`, branch `production` — see §17.6 |
| Frontend | Vercel | `frontend/vercel.json` |

The blueprint in `backend/render.yaml` still declares a Render PostgreSQL
database (`quix-postgres`) and wires `DATABASE_URL` to it. Production does not
use it: the live data is on Neon, and `DATABASE_URL` is set by hand on the
Render service.

The live API service was not created from the blueprint either. It was made by
hand in the dashboard, and differs from the file in three ways that matter:

| | Blueprint | Live service (checked 26.12.2026) |
| --- | --- | --- |
| Name | `quix-api` | `ls-backend` |
| Region | `ohio`, next to the database | `oregon` — every query crosses the continent (§17.6) |
| Health check | `/ping` | `/health`: change it under Settings → Health Checks once `/ping` is live (§17.4) |

Without a health check Render cannot tell a container that boots but never
answers from a healthy one, and switches traffic to it anyway. The region
cannot be changed on an existing Render service; moving next to the database
means a new service and pointing `api.learn-ls.com` at it.

## 17.1 Order of Operations

### First deployment

The order matters, because later steps depend on results from earlier ones.

1. **Register the domain and verify it in Resend.** Resend requires SPF and
   DKIM records on the domain before it will deliver, so the domain must exist
   first. Until the domain is verified, Resend rejects delivery to any address
   outside the account owner's.
2. **Create the database on Neon** and set `DATABASE_URL` on the Render service
   to its connection string (§17.6).
3. **Deploy the API to Render**, and confirm `/health` returns 200.
4. **Deploy the frontend to Vercel** with `VITE_API_URL` set to the live API.
   Vite inlines environment variables at build time, so this must be set
   before the first build and a change to it requires a rebuild, not a
   restart.
5. **Set `CORS_ORIGIN` and `FRONTEND_URL` on Render** to the frontend's final
   domain. These are the two values that cannot be known until step 4.
6. **Seed the production database once**, from a checkout, against the direct
   connection string (§17.6). Migrations run automatically on boot; seeding
   does not, so without this step the platform deploys with no subjects at all.

### A release

What a release that changes the schema or the content looks like — the way
`feat/nmt-format` went out on 14 September 2026.

1. **Take a Neon branch of `production`** (§17.6) with auto-delete off. It is
   the rollback point for everything below.
2. **Merge into `main`.** Render and Vercel both deploy `main` automatically.
   The API container runs `prisma migrate deploy` before it starts: its log
   must show `All migrations have been successfully applied.`, then
   `Nest application successfully started`. Confirm `/health`.
3. **Deploy before seeding, not after.** New content can carry question types
   the previous code cannot show; seeding first would put them in front of
   users on the old screens. The cost of this order is a window where content
   that depends on the new data is missing — a mock exam refuses with
   «бракує завдань» until the seed finishes.
4. **Repair retitled questions, then seed** (§17.1a), from a checkout of
   `main`, with `DATABASE_URL` set to the direct connection string. A full seed
   from a laptop takes about an hour: every statement crosses to us-east-2.
5. **Verify from outside.** `GET /api/v1/catalogue` is public and reads the
   production database: its `questionCount` per subject, and `totalQuestions`,
   must equal the published questions in a local database seeded from the same
   commit. It also shows the seed's progress while it runs.
6. **`unset DATABASE_URL`** in that terminal, and delete the Neon branch once
   production has run cleanly for a few days.

## 17.1a Retitled Questions

The seed identifies a question by `(topicId, title)`. That makes a rewritten
title a *different* question: the seed creates a new row and leaves the
original published beside it, so a database seeded before a retitling ends up
with both.

This has happened twice — the mathematics questions converted from Unicode to
LaTeX (docs/02-domain/question.md §10), and a handful of questions reworded by
the content audit (docs/09-content/question-audit.md). Together **587 titles**
changed since commit `870657b`, which production was seeded from before 14
September 2026. A database seeded at or before that commit must be repaired **before** it
is seeded again:

```bash
npx ts-node --compiler-options '{"module":"CommonJS"}' \
  prisma/scripts/sync-retitled-questions.ts --base 870657b            # dry run
npx ts-node --compiler-options '{"module":"CommonJS"}' \
  prisma/scripts/sync-retitled-questions.ts --base 870657b --write
```

Production has since been seeded from `6d59b7e` (14 September 2026), so that is
the base for the next production seed.

`--base` is the commit that database was last seeded from; the script reads the
old titles from it with `git show`, so it must run from a checkout of this
repository. Against a remote database, set `DATABASE_URL` for the command.

The script moves each question onto its current title and deletes the duplicate
the seed created, so question ids — and the QuestionAttempts, XP transactions
and statistics pointing at them — survive. It is idempotent, and it does
nothing at all on a database seeded after the retitle.

Two cases it deliberately does not decide on its own:

- **A duplicate that already has attempts** — someone answered the new row in
  the window between the seed and the repair. It is left alone and reported;
  the original then shows up as an orphan for a human to resolve.
- **Orphans** — questions in the database that no content file claims any more.
  They are always reported; `--prune-orphans` deletes the ones with no history.

Order matters. Repairing first, then seeding, is the clean path — the seed then
updates the moved rows in place (`0 created`). If the seed has already run and
created the duplicates, run the script and then **seed again**, so the rows it
moved pick up their new content.

Rehearsed against a copy of the pre-conversion database in all four cases:
repair-then-seed, seed-then-repair-then-seed, a database seeded only from the
current content (no-op), and a duplicate carrying an attempt. Each ended at
3 308 questions with no duplicate `(topicId, title)` pair and the attempt still
attached to its original question id.

## 17.2 Migrations

The container runs `prisma migrate deploy` before starting the server. This
replays committed migration files only — it never generates a migration and
never drops data, which is what makes it safe on every boot, and it is a no-op
once the database is current.

This assumes a single instance. A multi-instance deployment should move
migrations into a dedicated release step rather than racing them at boot.

## 17.3 Proxy Awareness

`TRUST_PROXY=1` is required on Render. Render terminates TLS one hop in front
of the container, so the real client address arrives in `X-Forwarded-For`.
Without this setting the rate limiter counts every request against the proxy's
address and throttles all users as though they were one client.

Never set it higher than the number of proxies that actually exist: each
trusted hop is one more header entry a client can forge.

## 17.4 Cold Starts

Render's free tier stops an instance after a period of inactivity, and the
next request pays roughly 50 seconds of start-up. Two consequences:

- the first visitor after a quiet period sees a long wait, which the frontend
  presents as a slow load rather than an error;
- the token refresh flow inherits that delay, so a session resumed after
  inactivity can appear to hang before it succeeds;
- a scheduled job is itself what wakes the instance, so it runs in the
  slowest half-minute of the day. On 01.10.2026 that was enough for the
  nightly demo reset to exceed Prisma's five-second default for an
  interactive transaction and be rolled back — with the database awake and
  answering in 317 ms, and under a thousand rows to delete. The wipe now asks
  for thirty seconds (`REMOVE_DEMO_TRANSACTION` in `src/demo/demo.service.ts`),
  which can go back to the default once the instance stops sleeping.

A paid instance removes all three. Without one, an outside monitor keeps the
instance awake through the day:

1. **Render → `ls-backend` → Settings → Health Checks → `/ping`.** Render polls
   this path every five seconds while the instance is up. On `/health` each poll
   is a query, so Neon would never scale to zero: 0.25 CU for some 19 hours a day
   is about 145 CU-hours a month against the free plan's 100, and past the
   allowance Neon suspends the database until the next month.
2. **cron-job.org → `https://api.learn-ls.com/ping`**, every ten minutes from
   07:00 to 23:59 Kyiv time (`*/10 7-23 * * *`). The first call of the morning
   pays the cold start and may be reported as a timeout; the instance is awake
   for the next one.

**Why not around the clock.** Render gives a workspace 750 free instance hours a
month, shared by every free service in it, and suspends all of them when they run
out. One instance that never sleeps takes 744 in a 31-day month, and the
workspace holds a second free service. The daytime schedule, with the hourly job
waking the API at night (§17.7), comes to about 600.

## 17.4b The session cookie

The refresh token is an HttpOnly cookie (docs/04-api/authentication.md §6.1),
and nothing new has to be set for it: it is host-only, so it needs no `Domain`,
and `Secure` follows `NODE_ENV`. What it does depend on is `CORS_ORIGIN` being
the site's exact origin, because the browser sends no cookies at all on a
cross-origin request unless the server allows credentials for that origin.

One consequence worth knowing before it surprises someone: a Vercel preview
deployment is served from `*.vercel.app`, which is a different site from
`learn-ls.com`, so `SameSite=Lax` withholds the cookie and nobody can sign in
there. Previews already could not reach the API — `CORS_ORIGIN` is a single
origin, not a list — so nothing was lost, but making previews work would now
mean a staging API on a subdomain of `learn-ls.com` rather than one more
allowed origin.

## 17.5 Secrets

Signing secrets are declared with `generateValue: true`, so Render generates
each one and no secret is committed. `CORS_ORIGIN`, `FRONTEND_URL`,
`RESEND_API_KEY`, `EMAIL_FROM` and `CRON_SECRET` use `sync: false`, which makes
Render prompt for them once and store them itself. `CRON_SECRET` is not
generated because the same value has to be copied into GitHub (§17.7).

`DATABASE_URL` is the exception to the blueprint: it is set by hand on the Render
service to the Neon connection string, and never written to a file in the
repository. The same holds on a laptop — `export` it for one terminal session,
and `unset` it when done, or the next Prisma command there reaches production.

`JWT_ACCESS_SECRET` also keys the deal of ordering and matching options
(`src/quiz/option-deal.util.ts`). Rotating it invalidates current access
tokens — clients renew them with the refresh token, which has its own secret —
and reorders the options of questions in unfinished sessions; answers are
stored by option id, so nothing is lost.

Rotate any key that has ever been committed or shared, regardless of whether
the exposure is believed to be contained.

## 17.6 Database (Neon)

The production database is a Neon project named `L&S`, branch `production`, in
AWS us-east-2 (Ohio). The API runs in Render's Oregon region (§17), so every
query crosses the continent. A full seed of 5 399 questions from a laptop takes
about an hour for the same reason.

Inside an interactive transaction that distance is a budget, not a detail:
Prisma closes one after five seconds by default. On 27.10.2026 completing a
52-question NMT block took 5.4 s and was rolled back — the review ladder was
written one statement per answer. It is now a handful of set-based statements
(`MistakeReviewRepository.recordAnswers`), and the completion asks for twenty
seconds (`FINALIZE_TIMEOUT_MS` in `src/quiz/services/quiz.service.ts`). Any new
transaction that loops over rows should be written the same way: count its
round trips, not its rows.

**Two connection strings.** Neon's Connect dialog offers a pooled string (the
host ends in `-pooler`, PgBouncer in transaction mode) and a direct one. Use the
**direct** string for anything that runs many statements in one go — the seed,
`sync-retitled-questions.ts`, a migration run by hand. Transaction pooling does
not keep prepared statements between transactions, and a long Prisma run
through it can fail midway. Both need `sslmode=require`.

**Branches are the backup.** Before a release that migrates or seeds, create a
branch of `production` (Branches → New branch, «Branch data and schema», auto-
delete off). It costs nothing until `production` diverges from it. To roll back,
point `DATABASE_URL` on Render at the branch, or restore `production` from it in
the Neon console. Delete it once the release has proved itself.

**Free plan.** Storage is capped at 0.5 GB; the database was about 40 MB before
the September 2026 seed. Compute scales to zero when idle, so the first query
after a quiet period pays a start-up delay on top of Render's own cold start
(§17.4).

## 17.7 Scheduled Jobs

The API keeps no clock of its own: on Render's free tier the process is stopped
between requests, and a timer inside a stopped process never fires. GitHub
Actions calls it from outside instead. `.github/workflows/hourly.yml` runs at
minute 17 of every hour and sends

```http
POST /api/v1/jobs/hourly
Authorization: Bearer <CRON_SECRET>
```

One run does five independent things:

| Step | What it does | Without the schedule |
| --- | --- | --- |
| Expired timers | Completes and scores timed sessions whose clock ran out | Waits until the owner opens the session |
| Abandoned sessions | Closes untimed sessions with no answer saved for 7 days, without a result (decision 23) | The session holds the owner's slot indefinitely |
| Deadline reminders | Emails recipients whose deadline is within 24 hours and who have not handed in (decision 25) | Only `POST /admin/notifications/due-reminders`, by hand |
| Mistakes email | Between 16:00 and 21:00 Kyiv time, emails learners who switched it on, have mistakes due, have not started a test that day and were not emailed in the last 20 hours; at most 60 a day (decision 48) | Not sent |
| Stale duels | Marks challenges nobody answered as expired | Waits until someone lists their duels |

Every step is idempotent — a reminder is claimed in `email_dispatches` before it
is sent, and a session can leave `ACTIVE` only once — so a late, repeated or
manual run is harmless. One failing step does not stop the others; the request
then answers 500, the workflow run turns red, and the API log names the step.
The response reports what was done:
`{ sessionsCompleted, sessionsAbandoned, remindersSent, mistakesEmailsSent, duelsExpired }`.

**Setup.**

1. Generate a secret: `openssl rand -base64 48`.
2. Render → the API service → Environment → `CRON_SECRET` = that value. The
   service restarts.
3. GitHub → Settings → Secrets and variables → Actions:
   - **Secrets** → `CRON_SECRET` = the same value;
   - **Variables** → `API_URL` = `https://api.learn-ls.com`.
4. Actions → «Hourly jobs» → Run workflow, and check that the run is green.

Without `CRON_SECRET` on the API the route answers 404, and without `API_URL`
in GitHub the workflow skips itself, so a fork or a local setup has neither
the endpoint nor a failing schedule.

**Limits of GitHub's schedule.** Scheduled runs can start late, by minutes or
more under load, and are occasionally dropped; the windows involved — 24 hours,
7 days — make that irrelevant. GitHub disables schedules in a repository with
no activity for 60 days; re-enable the workflow on the Actions tab. An hourly
request does not keep the instance awake: Render stops it after 15 idle
minutes, so a run at night usually pays a cold start, which the workflow's
90-second timeout and retries allow for. By day the monitor in §17.4 does that
job; GitHub's schedule is too loose for a fifteen-minute window.


## 17.7a Owner Alerts

Two things reach whoever runs the platform without them going to look: a
registration as it happens, and a summary in the morning.

They go to Telegram rather than to email. It arrives on a phone in a second,
costs nothing and has no sending quota — the platform's mail budget is for
learners, and a notification competing with a verification letter for the same
quota is a bad trade.

**What is sent.** A username and a role, never an email address. The audience
is school-age, their addresses are the most personal thing the platform holds,
and a chat log is not where they belong; a username is already public, since it
is the address of the public profile.

| Moment | Message |
| --- | --- |
| Registration | Who, which role, how many accounts exist now |
| Email confirmed | Who — the second half of the funnel's sharpest drop |
| Every morning | New accounts, how many confirmed, tests completed, people behind them |
| Sunday morning | The same over seven days, sent whether or not anything happened |

A quiet day sends nothing at all. A daily message saying nothing happened
trains its reader to stop opening the ones that do; the weekly summary goes
out regardless, so silence stays distinguishable from a bot that died.

**Where the numbers come from.** The existing tables — `users.createdAt`,
`quiz_sessions` — with demo accounts excluded, since the demo's eight are
rebuilt nightly and would drown everything else. Activity is counted from
completed tests rather than from sign-ins: `lastLoginAt` stopped being a fair
measure of who came back when sessions started surviving a closed browser
(decision 36), because a reader can now return daily for a week without the
login form being involved once.

**The schedule.** `.github/workflows/daily-digest.yml` at 06:11 UTC — nine in
the morning in Kyiv over summer, eight over winter. GitHub speaks only UTC, so
the hour drifts with daylight saving; that is accepted rather than worked
around. It sends

```http
POST /api/v1/jobs/daily
Authorization: Bearer <CRON_SECRET>
```

and answers `{ sent: ['day'] }`, or `{ sent: [] }` on a quiet day, so an empty
list is a real answer rather than an unanswered question about whether the job
ran. Unlike the demo reset, a retry here is not harmless — it would send the
digest twice — so only connection failures are retried, not a response the
server actually gave.

**Setup.** Both values are optional, and with either missing every message
goes to the application log instead. That is what a laptop and CI want, and it
means this can ship and deploy before the bot exists.

1. Create a bot through [@BotFather](https://t.me/BotFather) and keep the token.
2. Send the bot any message, then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` and read `result[0].message.chat.id`.
3. Render → the API service → Environment → `TELEGRAM_BOT_TOKEN` and
   `TELEGRAM_CHAT_ID`.

The test environment never binds Telegram even when a token is present, the
same rule `EmailModule` follows: a suite that registers accounts by the dozen
should not light up somebody's phone.

---

## 17.8 Error Reporting

Both applications report errors to Sentry, each to its own project, and each
does nothing at all without a DSN — locally, in CI and in every test the SDK
never initialises.

| Where | Variable | Set on |
| --- | --- | --- |
| API | `SENTRY_DSN` | Render (`sync: false` in the blueprint) |
| Frontend | `VITE_SENTRY_DSN` | Vercel, Production environment |

Vite inlines its variable at build time, so changing the frontend DSN requires
a redeploy rather than a restart.

**What is reported.** On the API, only responses of 500 and above: a 400, 401,
403, 404 or 409 is the contract working, and reporting those would bury real
failures under refused logins. In the browser, render-time crashes caught by
the error boundary and the router's error element; a failed API call is not
reported twice, since the API reports its own.

**What is never sent.** Request bodies — the login form posts a password
through the same pipeline — headers, cookies and the user. `sendDefaultPii` is
off on both sides and `beforeSend` strips what remains (`backend/src/instrument.ts`,
`frontend/src/lib/sentry.ts`). Session replay and tracing are deliberately not
enabled: a recording of a school student's screen is not something this product
needs to hold, and tracing would spend the free plan's quota on timings nobody
is reading.

**Quota.** The free plan allows about 5 000 events a month. Identical errors
group into one issue but still count per event, so the alert rule is «a new
issue», not «every event».

`backend/src/instrument.ts` is imported before anything else in `main.ts`: the
SDK instruments modules as they load, and whatever is required before it stays
uninstrumented.

## 17.9 Public Demo

Two accounts anyone may sign in with, listed in the README:

| Account | Email | Password |
| --- | --- | --- |
| Student | `demo-student@learn-ls.com` | `LsDemo2026!` |
| Teacher | `demo-teacher@learn-ls.com` | `LsDemo2026!` |

Behind them sit six classmates nobody signs in as, so the teacher's review has
a class in it and the student has someone to have duelled.

**What it contains.** Three weeks of the student's own practice across four
subjects, two mock papers (one above the threshold, one short of it), three
earlier review sessions — so mistakes sit on every rung of the ladder, with some
due today — a finished duel, and a group with three pieces of
homework: one past its deadline and handed in by most of the class, one open,
one a mock paper just issued.

**How it is built.** `src/demo/demo.service.ts` drives the product's own
services — groups are created and joined, homework is issued and started, and
every sitting is completed by the quiz engine. Only the answers are written in
bulk, marked by the engine's own `evaluateAnswer`. The scores, XP, statistics
and mistake ladder are therefore the ones the product computed. Each sitting is
then moved back to a day in the past, together with the ladder rows and
exposures it created, so the history reads as weeks rather than a minute.

**What a demo account cannot do.** `User.isDemo` marks the accounts, and:

- `NotDemoGuard` refuses changing the password, profile, avatar or the public
  profile switch, and deleting the account — anyone could otherwise lock the
  next visitor out or rename the account into something that greets them;
- password recovery ignores the demo addresses, silently, as for an unknown
  address;
- the demo is sealed: a real account cannot join a demo group, and duels
  between demo and real accounts are refused both ways, each answered as an
  unknown code or username. This is what makes the reset safe — deleting the
  demo can never take a real learner's work with it.

The interface says so rather than failing: Settings shows one explanation in
place of its forms, and the profile hides the edit link.

**The reset.** `.github/workflows/demo-reset.yml` calls
`POST /api/v1/jobs/demo-reset` every night at 00:23 UTC with the same
`CRON_SECRET` as the hourly job. The API answers 202 at once and rebuilds in the
background — about a minute against production, far longer than a scheduler's
request should stay open. A reset already running is left alone (`started:
false`). A failure is logged and reported to Sentry. The rebuild deletes every
demo account with everything it made and creates the demo again from nothing,
so however often it runs, exactly one demo exists afterwards.

**First run after a deploy.** Actions → «Demo reset» → Run workflow. Until then
the demo accounts do not exist.

## 17.10 Content Security Policy

The site's pages carry a CSP from `frontend/vercel.json`. The API sends none
(`helmet({ contentSecurityPolicy: false })` in `main.ts`): it answers JSON only,
and a policy protects the document that runs scripts, which Vercel serves.

**It is enforced** (`Content-Security-Policy`, since 29.10.2026). It ran in
report-only mode from 27.10.2026. Before the switch, production was walked with
the header rewritten to the enforced key on the way in: the guest pages, the
demo student's screens (results with KaTeX, the mock exam, statistics, mistake
review, duels) and the demo teacher's (the question bank, a group, homework
reviews), 26 pages at desktop and phone width, with no violation. The same
walk raises one as soon as an inline script is added to a page, so a clean run
means something. `src/lib/csp.test.ts` fails if the key goes back to
report-only.

**Reports.** `report-uri` stays: the browser still sends every blocked load to
the frontend's Sentry project, where it arrives as a «CSP» issue naming the
directive and the blocked address. Now each one is something a reader could
not load. A report that names a browser extension (`chrome-extension://…`) is
noise and can be ignored.

**If something breaks.** The quick way back is to rename the key to
`Content-Security-Policy-Report-Only` and redeploy, which keeps the reports;
then widen the one directive the report names, never the whole policy.

**Not walked before the switch:** the live duel socket, since the demo
accounts get none. `connect-src` names `wss://api.learn-ls.com`, and the
socket's client library is a same-origin chunk, so it is allowed; a real
learner's game would show up in Sentry first if not.

**What it allows, and why.**

| Directive | Value | Reason |
| --- | --- | --- |
| `script-src` | `'self'` + one hash | The theme snippet in `index.html` runs inline before React; it is allowed by its hash and nothing else inline is |
| `style-src` | `'self' 'unsafe-inline'` | KaTeX's output carries `style` attributes and is inserted as HTML |
| `connect-src` | `'self'`, the API over `https` and `wss`, Sentry's ingest host | XHR, the live duel socket, error reports |
| `img-src` / `font-src` | `'self' data: blob:` | Question images, avatars and fonts are all served by the site itself |
| `frame-ancestors` | `'none'` | Same intent as `X-Frame-Options: DENY` |

**The hash has to follow the snippet.** Any edit to the inline `<script>` in
`index.html` changes its SHA-256, and the old hash would then block the theme
script — the light theme would flash dark on every load.
`src/lib/csp.test.ts` fails when the two disagree, and its message names the
`'sha256-…'` value the policy should contain; copy it into `vercel.json`.

---

# 18. Future Improvements

Possible future enhancements include:

- blue-green deployments;
- zero-downtime deployments;
- automatic rollback;
- canary releases;
- infrastructure as code.

These features are outside the MVP.

---

# 19. Success Criteria

The deployment strategy is considered successful if it:

- enables reliable releases;
- minimizes downtime;
- protects production data;
- supports automated deployment;
- scales with future infrastructure needs.