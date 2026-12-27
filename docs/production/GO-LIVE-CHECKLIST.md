# SmartVote production go-live checklist

**Scope:** FREE-plan multi-tenant election management for universities, NGOs, companies and other organizations.

This checklist is an operator runbook, not a security certification. Do not use SmartVote for a legally binding or high-stakes election until an independent election-security review and the required institutional/legal approvals are complete.

## 1. Required runtime configuration

Configure these values in the hosting provider's encrypted environment settings. Never commit real values to Git.

| Variable | Requirement |
|---|---|
| `DATABASE_URL` | PostgreSQL connection URL for the production database. |
| `APP_URL` | Public HTTPS application URL used in verification, invitation and password-reset links. |
| `APP_ORIGIN` | Exact HTTPS origin of the browser application; it must match the origin of `APP_URL`. |
| `RESEND_API_KEY` | Resend API key for transactional email. |
| `EMAIL_FROM` | Sender address on a domain verified with Resend. |
| `MFA_ENCRYPTION_KEY` | 32-byte key encoded as 64 hexadecimal characters. |
| `BALLOT_ENCRYPTION_KEY` | Independent 32-byte key encoded as 64 hexadecimal characters. |
| `BALLOT_INTEGRITY_KEY` | Another independent 32-byte key encoded as 64 hexadecimal characters; must differ from the encryption key. |
| `REQUIRE_ADMIN_MFA` | Set to `true` so OWNER and ADMIN actions require enrolled MFA. |
| `NODE_ENV` | Set to `production` behind HTTPS. |

Generate each cryptographic key independently with `openssl rand -hex 32`. Do not reuse keys, put them in source control, or rotate them without a planned migration/re-encryption procedure.

Gemini is optional and is not required for core identity, election administration or ballot workflows. AI output must never be treated as an official election decision or result.

## 2. Database and first organization

1. Provision a PostgreSQL database and retain its backup/restore credentials in a secure secret manager.
2. Install the exact dependency versions from the committed lockfile when available.
3. Run `npm run db:validate`.
4. Run `npm run db:migrate:deploy` against the intended database.
5. Set the one-time `BOOTSTRAP_ORG_*` and `BOOTSTRAP_ADMIN_*` variables securely.
6. Run `npm run bootstrap:tenant` exactly once against a new, empty database.
7. Remove all `BOOTSTRAP_*` variables immediately after successful bootstrap.
8. Sign in, enroll owner/admin MFA, store recovery codes securely, and confirm that privileged actions are blocked until MFA is enabled.

Do not run bootstrap against an existing database. Do not paste passwords, connection strings or generated keys into issues, pull requests or chat.

## 3. Verify runtime readiness

After deployment configuration and migrations, request `/api/ready`.

The endpoint returns HTTP 200 only when:
- `NODE_ENV=production` is set;
- a PostgreSQL URL is configured and the database can be reached;
- Prisma migration history is present with no unfinished migration, and the core organization, user, election, ballot, participation, audit and rate-limit tables exist;
- the application URL and origin are valid HTTPS origins and match;
- transactional email credentials and sender are configured;
- MFA and ballot cryptographic keys have the required format;
- ballot encryption and integrity keys are different; and
- mandatory admin MFA is enabled.

HTTP 503 means the service is not ready. The response reports failed check names only; it never returns secret values. Database connectivity, migration history and core table presence are tested. Email configuration is checked for presence only—no test email is sent and provider delivery is not certified by this endpoint.

## 4. Verify core workflows in a non-production test organization

- Organization owner signup, email verification and sign-in.
- Password reset, session revocation and MFA enrollment/recovery.
- Tenant isolation: a user in one organization cannot read or mutate another organization's records.
- Organization member invitations, role enforcement and audit events.
- Draft election creation, position creation, voter eligibility import and candidate approval.
- Election launch only when the voting window, positions, approved candidates and eligible voters are valid.
- One encrypted ballot per eligible voter, duplicate submission rejection and integrity-failure handling.
- Results only after the election is complete, with ballot/participation counts reconciled.
- FREE limits: 2 elections per UTC calendar month, 1 active election, 200 voters per election, 5 positions, 20 candidates and 3 admin/manager seats.

Use synthetic test accounts and ballots. Never seed real voter data into a test environment.

## 5. Election-integrity release gates

The current application has encrypted ballot storage and post-election aggregate tallying, but that does not independently prove end-to-end ballot secrecy, coercion resistance, verifiability, key custody or tamper resistance against privileged operators.

Before any real election:
- complete and document a formal threat model;
- obtain an independent cryptographic and application-security assessment;
- define key generation, custody, backup, rotation and incident-recovery procedures;
- independently verify ballot anonymity and tally correctness;
- complete concurrency/load, accessibility, privacy and disaster-recovery tests;
- obtain the organization's election rules, legal approvals and operational sign-off.

Do not describe a successful build, a passing readiness endpoint or a CI test suite as proof that a real election is secure.

## 6. Free-tier operational limits

The selected hosting/database tiers are free tiers and do not provide a production SLA. Confirm their current resource, connection, storage, backup and suspension limits before accepting real organizational workloads. No paid plan, trial, payment gateway or billing flow is part of this launch scope.

## 7. Release decision

Record the commit SHA, environment, migration result, CI run, readiness response, test evidence, reviewer sign-off and rollback owner. Keep production deployment disabled until the owner explicitly approves the release.
