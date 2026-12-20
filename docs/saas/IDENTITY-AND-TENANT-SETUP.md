# SmartVote SaaS foundation: setup and operating limits

## What this change implements

- PostgreSQL data model for organizations, users, memberships, sessions, elections, candidates, eligibility, participation, anonymous ballot payload storage, audit records and subscriptions.
- A one-time, operator-controlled first-tenant bootstrap command.
- Scrypt password hashing, opaque random session tokens, SHA-256 token hashes at rest, HttpOnly/SameSite cookies and database-backed session revocation.
- Organization sign-in based on an active database membership. The browser cannot choose its own role.
- A tenant-context endpoint that resolves the organization slug against the signed-in user's active memberships.
- Atomic PostgreSQL-backed sign-in throttling.
- Production API deny-by-default behavior for legacy prototype endpoints that do not yet have persistent tenant authorization.

## Required environment

Copy `.env.example` to `.env` for local development and configure:

- `DATABASE_URL`: PostgreSQL connection string.
- `APP_ORIGIN`: exact browser origin, including scheme and port.
- `APP_URL`: public application URL used in email verification links.
- `RESEND_API_KEY` and `EMAIL_FROM`: verified Resend transactional email credentials/sender.
- `NODE_ENV`: use `production` only behind HTTPS.

Never commit actual credentials or paste them into source files.

## First tenant bootstrap

1. Provision an empty PostgreSQL database and apply migrations with `npm run db:migrate:deploy`.
2. Set the one-time `BOOTSTRAP_ORG_*` and `BOOTSTRAP_ADMIN_*` variables in a secure runtime or local secret manager.
3. Run `npm run bootstrap:tenant` exactly once against the empty database.
4. Remove every `BOOTSTRAP_*` variable immediately.
5. Sign in using the organization slug, admin email and bootstrap password.

The bootstrap command refuses to run if the database already contains an organization. It creates one organization, its verified OWNER membership and a FREE trial subscription. For subsequent organizations, use the public self-service registration flow described below.

## Organization self-service onboarding

- `POST /api/organizations/register`: creates an organization in `PENDING_VERIFICATION` state, an unverified OWNER account, membership and FREE trial subscription. It sends a one-time email verification link through Resend. The endpoint is same-origin protected and rate-limited. The tenant remains unavailable to sign in or accept invitations until the owner verifies the email.
- `POST /api/auth/verify-email`: consumes the one-time verification token, marks the owner email as verified and writes an audit event.
- `POST /api/auth/verification/resend`: requests a new verification link. The response does not disclose whether an account exists.
- `POST /api/auth/password-reset/request`: sends a one-time reset link to a verified account, with the same generic response for known and unknown emails.
- `POST /api/auth/password-reset/confirm`: consumes a 30-minute token, updates the password and revokes every active session for that account.
- `POST /api/tenant/invitations`: OWNER/ADMIN only; creates a 72-hour, one-time invitation and sends a secure Resend link when email is configured. Outside production, it can return a one-time token for manual secure sharing.
- `PATCH /api/tenant/invitations/:invitationId/revoke`: revokes a pending invitation.
- `POST /api/invitations/accept`: accepts a one-time invitation token, creates/verifies a new account when required and activates the invited membership. Email links open the in-app acceptance form automatically.
- `GET /api/auth/mfa/status`: returns the current account's MFA state and whether the server is configured for MFA.
- `POST /api/auth/mfa/setup`: OWNER/ADMIN only; creates an encrypted TOTP secret and returns a one-time provisioning secret/URI.
- `POST /api/auth/mfa/enable`: verifies a six-digit TOTP code, enables MFA, revokes other sessions and returns ten one-time recovery codes.
- `POST /api/auth/mfa/disable`: OWNER/ADMIN only; requires a valid TOTP or unused recovery code.
- Email delivery requires `APP_URL`, `RESEND_API_KEY` and `EMAIL_FROM`. No email API key is committed to the repository. Configure a verified sender domain in the deployment secret manager.

## Authentication API

- `POST /api/auth/login`: email, password and organizationSlug; sets a server-managed HttpOnly cookie.
- `POST /api/auth/logout`: revokes the current session and clears the cookie.
- `GET /api/auth/me`: returns the authenticated account and active memberships.
- `POST /api/tenant/context`: requires a same-origin request and `x-organization-slug`; switches the active tenant only after verifying an active membership.
- `GET /api/tenant/organization`: returns the active tenant's organization profile only.
- `PATCH /api/tenant/organization`: OWNER and ADMIN only; updates the organization name, official contact email and optional HTTPS logo URL. Tenant slug, type and lifecycle status are read-only. Every update is recorded in the organization audit log.
- `GET /api/tenant/elections`: lists election records for the session's active organization only.
- `POST /api/tenant/elections`: creates a DRAFT election for OWNER, ADMIN or ELECTION_OFFICER memberships.
- `GET /api/tenant/elections/:id` and `PATCH /api/tenant/elections/:id`: retrieve and update only elections belonging to the active organization; only DRAFT records can be edited.
- `GET /api/tenant/elections/:id/positions` and `POST /api/tenant/elections/:id/positions`: list and create positions within a DRAFT election. Position creation is role-protected and audited.

State-changing authentication requests require a same-origin `Origin` header. Set `APP_ORIGIN` to the exact public origin in production. Do not enable broad CORS for these cookie-authenticated routes.

## Important limitations — not yet a production election system

This is the identity and tenant foundation, not the completed SaaS product.

- Organization self-service registration, one-time email verification, Resend-backed invitation delivery and one-time invitation acceptance are implemented. If email delivery fails, the pending invitation is revoked. Production refuses to create invitations without configured email delivery; non-production environments can use the manual secure-share fallback. Password reset and optional TOTP MFA are implemented. MFA uses encrypted secrets, one-time recovery codes and login challenges. Set `REQUIRE_ADMIN_MFA=true` only after owners/admins have enrolled; otherwise MFA remains optional. The bootstrap owner is marked verified because the operator provisions that identity out of band.
- Tenant-scoped member management, invitations and basic organization profile settings are implemented. Logo upload/storage, clubs, advanced audit reporting and subscription billing are not complete. Draft election/position management, voter eligibility import for active VOTER/CANDIDATE members, candidate applications, candidate review, election launch/scheduling, encrypted ballot submission, one-vote-per-voter enforcement and verified post-election aggregate tally are implemented. Live tally and independently verifiable public results are not.
- Legacy demo APIs outside identity, tenant context, election lifecycle, ballot and aggregate-results modules return `503 MODULE_NOT_READY` outside explicit development mode. Do not remove the production allowlist guard until each module has server-side authorization and integration tests.
- The browser tenant landing page shows only verified account/organization context. It does not represent live election data.
- The schema deliberately separates voter participation from ballot contents. This separation alone does **not** prove ballot anonymity: timestamps, operational logs, encryption-key custody, administrator access and correlation risks still require a formal threat model and independent cryptographic review.
- A basic encrypted ballot workflow and post-election aggregate tally are implemented, but this is not an independently verifiable or cryptographically unlinkable secret-ballot protocol. Do not load real voter registers or run legally binding/high-stakes elections until independent election-security review, key-custody procedures, backup/restore drills and operational controls are complete.

## Multi-factor authentication operations

- Set `MFA_ENCRYPTION_KEY` to a securely generated 32-byte hexadecimal key (64 hex characters). Keep it stable and backed up in a secret manager; changing it without re-encrypting stored TOTP secrets prevents authenticator login.
- TOTP uses SHA-1, six digits and a 30-second time step with a small clock-drift window, compatible with standard authenticator apps.
- Recovery codes contain 80 bits of random entropy, are stored only as hashes and each can be used once. They are displayed only when MFA is enabled; users must store them securely. TOTP time steps are atomically consumed and cannot be replayed.
- MFA is optional by default. After all privileged users have enrolled, set `REQUIRE_ADMIN_MFA=true` to block OWNER/ADMIN actions for accounts without MFA. Such users can still sign in to complete enrollment.
- The server returns the setup secret once. If a user loses both their authenticator and all recovery codes, account recovery requires a controlled operator procedure.

## Election lifecycle and ballot submission

- `POST /api/tenant/elections/:electionId/launch`: OWNER/ADMIN/ELECTION_OFFICER only. Requires a valid voting window, at least one position, at least one approved candidate per position and at least one eligible voter. It moves the election to `SCHEDULED` or `ACTIVE`.
- Scheduled elections move to `ACTIVE` when their start time is reached; active elections move to `COMPLETED` after their end time. The API synchronizes these states when election lists/details or ballot status are read.
- `GET /api/tenant/elections/:electionId/ballot-status`: reports the authenticated member's eligibility and whether a ballot has been submitted.
- `POST /api/tenant/elections/:electionId/ballots`: accepts one approved candidate per position, only for an active eligible voter/candidate membership and within the election time window. A unique database constraint prevents a second participation record for the same voter/election.
- `GET /api/tenant/elections/:electionId/results`: OWNER/ADMIN/ELECTION_OFFICER/AUDITOR only, and only after completion. It decrypts and verifies every ballot, checks ballot/participation counts and returns aggregated candidate totals only; individual ballot payloads are never returned. Integrity failures are audited and suppress the entire result set.
- Ballot selections are encrypted with AES-256-GCM. An independent HMAC key protects the encrypted payload integrity. The ballot table has no voter foreign key; voter participation and the encrypted ballot are stored separately. The API returns a random receipt once and stores only its hash.

### Ballot key configuration and privacy limitations

- Set `BALLOT_ENCRYPTION_KEY` and `BALLOT_INTEGRITY_KEY` to two independently generated 32-byte hexadecimal keys (64 hex characters each). Example: run `openssl rand -hex 32` twice in a trusted terminal. Keep both stable and backed up in a secret manager.
- The keys must be different. Do not commit real key values or put them in frontend code.
- The current design separates the voter participation record from the encrypted ballot payload, but both are stored in the same database and their timestamps may be correlated. It is **not** a cryptographically unlinkable or independently audited secret-ballot protocol.
- Do not use this implementation for legally binding, high-stakes or public elections until independent election-security experts review the threat model, ballot secrecy, key custody, tallying, verifiability, coercion resistance, operational controls and recovery procedures. The current results endpoint is a post-election aggregate tally only; it is not live results publication or an independently verifiable election protocol.

## Before production use

Complete independent security review, TLS and trusted proxy configuration, secret management, database backup/restore drills, monitoring, MFA for privileged users, tenant-isolation integration tests, and a documented incident response plan.
