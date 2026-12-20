# SmartVote Platform — Repository Audit

**Audit date:** 2026-12-20  
**Repository:** `johncharlessarwi-dot/smartvote-platform`  
**Scope:** Multi-tenant SaaS for universities, companies, NGOs and other organizations  
**Branch audited:** `main`  
**Decision:** **NOT READY for production elections. Demo/prototype use only.**

## Executive summary

The repository contains a React 19 + TypeScript + Vite frontend and an Express API. It has useful UI concepts, a small input-validation test suite, a build/typecheck workflow, and explicit prototype warnings. However, core product claims in the UI and architecture metadata are ahead of the implementation. Authentication, durable persistence, tenant isolation, candidate workflows, ballot casting and verified results are not implemented as production services.

Do not connect real voters or use this system to conduct an election until the P0 controls below are implemented and independently reviewed.

## Findings

| ID | Severity | Area | Evidence from `main` | Required action |
|---|---|---|---|---|
| SV-001 | **Critical / P0** | Authentication | `src/App.tsx` initializes the organization session as logged in and supplies a hard-coded demo token. The client login handler creates another token locally. `server.ts` returns HTTP 501 for register, login, logout and refresh-token routes. | Remove demo auto-login and fake tokens. Implement verified server-side identity, session lifecycle, password/identity-provider integration, MFA for privileged roles, and session revocation. |
| SV-002 | **Critical / P0** | Tenant isolation / RBAC | Organization, club and user context is maintained in browser state. API list routes return shared in-memory mock arrays and do not enforce authenticated tenant membership. A role selector or client-provided organization ID is not an authorization boundary. | Add server-verified tenant context and membership checks on every tenant-owned request. Enforce organization-scoped queries and object-level authorization; add cross-tenant negative tests. |
| SV-003 | **Critical / P0** | Persistence | `server.ts` stores mock organizations, users, clubs, elections and candidates in process memory. A Prisma schema is embedded as an architecture metadata string; no active Prisma client/database integration or checked-in `prisma/schema.prisma` was found on `main`. | Introduce a real migration-managed PostgreSQL schema and Prisma client, with transactions, constraints, indexes, backups and restore tests. Do not silently migrate or overwrite existing data. |
| SV-004 | **Critical / P0** | Ballot secrecy and vote casting | `POST /api/voting/cast-vote` and voter-status routes return HTTP 501. The embedded conceptual schema links each Vote to a voter identity and candidate; this design does not establish ballot anonymity. | Design identity/eligibility tracking separately from ballot contents. Define a threat model, cryptographic protocol, key custody, duplicate-vote prevention, independent audit and recovery procedures before implementing live ballots. |
| SV-005 | **Critical / P0** | Results integrity | `GET /api/results/live/:electionId` returns hard-coded sample totals and explicitly labels them `DEMO_ONLY_NOT_VERIFIED_RESULTS`. | Keep demo results visibly marked and isolated from real election views. Build verifiable tallying from durable cast-vote records and independent reconciliation. |
| SV-006 | **High / P1** | Election and candidate workflows | Creation, update, nomination and approval endpoints return HTTP 501. GET routes expose demo arrays rather than tenant-scoped records. | Implement election lifecycle state transitions, eligibility rules, candidate approval and immutable decision history with server-side authorization. |
| SV-007 | **High / P1** | AI authorization and trust | AI input validation checks prompt shape and an allowed role list, but the API accepts `userRole` and `organizationName` from the request body rather than deriving them from an authenticated principal. With a Gemini key configured the endpoint returns 501; without it, it returns canned demo answers. | Derive role and tenant from verified server identity, ground responses only in authorized election data, rate-limit, redact personal data and label AI output as informational—not official results or election decisions. |
| SV-008 | **High / P1** | Demo data / privacy | `src/App.tsx` contains hard-coded organization and candidate profiles, including personal-looking contact and student information. | Replace with clearly synthetic fixtures, keep fixtures out of production data paths and remove unnecessary personal data from source control. |
| SV-009 | **Medium / P2** | Dependency maintenance | `main/package.json` still declares Vite 6 and React plugin 5. PR #32 aligns Vite 8 and plugin 6 and has a successful CI run; separate open PRs #30 and #31 target the same dependency compatibility issue and are not mergeable. | Review and merge one verified compatibility PR only; close/supersede duplicate dependency PRs after the selected PR lands. Keep package metadata and lockfile strategy consistent. |
| SV-010 | **High / P1** | Test coverage | The checked-in tests include AI input parser regression cases. The current CI workflow runs install, lint/typecheck, tests and production build, but the surfaced test suite does not demonstrate authentication, tenant-boundary, database, ballot-secrecy or election-lifecycle integration coverage. | Add unit, API integration, tenant-isolation, concurrency, privacy, migration and end-to-end tests. Require checks before merging. |

## CI and pull-request evidence

- Latest inspected `main` push workflow: run **180**, completed successfully. Its job completed dependency installation, `npm run lint`, `npm test` and `npm run build`.
- PR **#32** (`fix/smartvote-vite8-plugin-react6-compat`): changed only `package.json`; its inspected workflow run **178** completed successfully; GitHub reported the PR mergeable at audit time.
- PRs **#30** and **#31** are separate Vite / React plugin dependency updates and GitHub reported them not mergeable at audit time. PR **#23** is an older overlapping Vite/plugin update.
- PR **#33** (engineering standard and acceptance checklist) is already merged.
- No open repository issues were returned by the inspected issue search. This is not a substitute for source-code or runtime coverage.

## Recommended implementation order

### Phase 0 — Contain prototype behavior
1. Remove automatic privileged login and all fake client tokens.
2. Add an unmistakable demo-mode boundary; prevent demo data from being presented as live election data.
3. Ensure unsupported auth, voting and admin actions fail closed with clear user-facing states.
4. Remove or replace personal-looking sample records with synthetic fixtures.

### Phase 1 — Identity and tenant foundation
1. Select and document the identity/session approach.
2. Add users, organizations, memberships and explicit role/permission policies.
3. Derive tenant context from authenticated identity; enforce it in API and data access.
4. Add tenant A/B isolation and privilege-escalation regression tests.

### Phase 2 — PostgreSQL and domain workflows
1. Add real Prisma schema, migrations and database client.
2. Implement organization, club, election, position and candidate workflows.
3. Enforce lifecycle transitions and eligibility rules transactionally.
4. Add migration, backup, restore and audit-log tests.

### Phase 3 — Election integrity
1. Complete a formal threat model and ballot-secrecy design before coding the ballot store.
2. Separate voter eligibility/participation records from anonymous ballot records.
3. Define cryptographic key management, verifiable tallying, audit evidence and incident recovery.
4. Commission independent security and election-integrity reviews before any real election.

### Phase 4 — Product readiness
1. Add role-specific organization, election officer, candidate and voter experiences backed by real APIs.
2. Add notifications, accessible responsive UI, localization and PWA behavior.
3. Add monitoring, rate limits, operational runbooks, backup drills and security reporting.
4. Complete end-to-end and load tests; only then prepare a production release plan.

## Acceptance gates

- No default privileged account, demo token or client-side authorization.
- Every tenant-owned API route has server-side authorization and tenant-scope tests.
- All production data is persistent, migration-managed and recoverable.
- Ballot contents cannot be linked to voter identity by ordinary application operators or logs.
- Results are reproducible and independently auditable; demo results cannot be mistaken for real results.
- Security, accessibility, reliability and performance checks have inspectable evidence.
- A qualified independent reviewer signs off before real-world election use.

## References

- OWASP Multi-Tenant Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- OWASP Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- NIST Voting System Security Objectives: https://www.nist.gov/itl/voting/security-objectives
- International IDEA, Online Voting: Current and Future Practices: https://www.idea.int/publications/catalogue/html/online-voting-current-and-future-practices

## Audit limitations

This is a source and GitHub metadata audit, not a penetration test, formal cryptographic review, production database inspection or local runtime execution. CI results are GitHub Actions evidence for the inspected commits only. Findings must be rechecked against the exact commit being released.
