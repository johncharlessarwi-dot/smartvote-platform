# Tenant election management

## Implemented in this phase

All routes use the authenticated session's active organization ID. No route accepts a client-supplied organization ID as the data boundary.

| Method | Route | Permission | Behavior |
|---|---|---|---|
| GET | `/api/tenant/elections` | Active tenant member | List elections for the active organization, including position names/counts. |
| POST | `/api/tenant/elections` | OWNER, ADMIN, ELECTION_OFFICER | Create a DRAFT election. |
| GET | `/api/tenant/elections/:id` | Active tenant member | Read one election only if it belongs to the active organization. |
| PATCH | `/api/tenant/elections/:id` | OWNER, ADMIN, ELECTION_OFFICER | Update title, description and dates while the election remains DRAFT. |
| GET | `/api/tenant/elections/:id/positions` | Active tenant member | List positions for an election in the active organization. |
| POST | `/api/tenant/elections/:id/positions` | OWNER, ADMIN, ELECTION_OFFICER | Add a uniquely named position to a DRAFT election. |

All POST/PATCH operations require a same-origin `Origin` header and use the HttpOnly session cookie. The active organization and role are resolved from the database session and membership. Mutations and their audit records are committed in the same transaction.

## Validation and invariants

- Election title: 3–120 characters.
- Election description: at most 2,000 characters.
- Position name: 2–80 characters; unique within an election.
- Position description: at most 500 characters.
- Dates must be ISO timestamps. If both are supplied, end must be later than start.
- New elections are always created as `DRAFT`; clients cannot set status.
- Only DRAFT elections can be edited or receive positions.
- Election and position reads/writes are scoped by the active organization.
- Mutations create audit events with actor, organization, target and action.

## Not implemented yet

Scheduling/activation, voter eligibility/import, candidate nominations and approval, notification delivery, ballot casting, tallying, publication and billing are not enabled by this phase. Do not interpret a DRAFT election record as an election ready to run. Ballot secrecy requires a separate cryptographic design and independent review.
