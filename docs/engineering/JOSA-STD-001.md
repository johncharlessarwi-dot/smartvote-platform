# JOSA Enterprise Engineering Standard (JOSA-STD-001)

Version 1.0 | Effective 2026-12-16 | Owner: JOHN ONLINE SERVICES AND APPLICATIONS

This policy defines the required engineering baseline for this repository. It is a quality target, not a claim that all capabilities are already implemented.

## Architecture
- Use the technology appropriate to the project; prefer Next.js, React and strict TypeScript for new web applications.
- Prefer PostgreSQL + Prisma for new relational-data projects.
- Preserve existing database, authentication, payment, storage and hosting integrations until a reviewed migration plan, backup, rollback plan and compatibility tests are approved.
- Separate UI, business logic and data access; validate untrusted inputs server-side.
- Document architecture decisions, data flows, environment variables and operational dependencies.

## Product quality
- Responsive mobile-first UI, consistent design system and accessible components.
- Keyboard navigation, visible focus, semantic HTML and reduced-motion support.
- Explicit loading, empty, validation, success and error states.
- AI, when in scope, must be server-mediated, validated, rate-limited, cost-monitored and resilient to provider failure.
- Admin functions require server-side RBAC and audit events.
- PWA caching must not expose private/authenticated data.
- English and Kiswahili localization where required by product scope.
- Analytics must minimize personal data and respect privacy/consent requirements.

## Security
- Follow OWASP secure-development practices and least privilege.
- Enforce authorization on every protected server operation.
- Protect sessions/cookies; mitigate CSRF, XSS, injection and abuse.
- Keep secrets out of source control; .env.example contains safe placeholders only.
- Scan dependencies; remediate critical/high vulnerabilities before release or record approved exception.
- Maintain backups and verify restoration for persistent production data.
- Never log credentials, tokens, payment data or unnecessary personal information.

## Testing and delivery
- Run applicable lint, typecheck, unit/integration, end-to-end and production-build checks.
- Validate migrations in staging before release.
- Verify SEO, accessibility, performance, PWA, localization, analytics and key user journeys where applicable.
- Use reviewable pull requests, CI evidence, monitoring, rollback notes and release documentation.
- Never deploy production from an unreviewed feature branch.

## Acceptance
Each requirement must be PASS with evidence, FAIL with remediation, NOT APPLICABLE with a reason, or NOT VERIFIED when evidence is missing. A checkbox is not evidence. No production-readiness claim while critical blockers remain.

Engineering principle: Build products that work, protect users, perform reliably, remain maintainable and deliver measurable value.
