import type { Prisma } from "@prisma/client";
import { PLAN_LIMITS, PLAN_LIMIT_LABELS, type PlanLimitName } from "../config/plans";
type Tx = Prisma.TransactionClient;
export function wouldExceedPlanLimit(limitName: PlanLimitName, currentUsage: number, additionalUsage = 1): boolean {
 const maximum = PLAN_LIMITS.FREE[limitName];
 return maximum !== null && currentUsage + additionalUsage > maximum;
}
export function planLimitResponse(limitName: PlanLimitName, currentUsage: number, maxAllowed: number) {
 return { code: "PLAN_LIMIT_EXCEEDED" as const, error: "Your FREE plan limit has been reached.", limitName, limit: PLAN_LIMIT_LABELS[limitName], currentUsage, maxAllowed, message: "Contact us to increase your limits" };
}
export async function recordPlanLimitBlock(tx: Tx, input: { organizationId: string; userId?: string | null; limitName: PlanLimitName; currentUsage: number; maxAllowed: number; targetType: string; targetId?: string | null }) {
 await tx.auditLog.create({ data: { organizationId: input.organizationId, userId: input.userId ?? null, action: "PLAN_LIMIT_EXCEEDED", targetType: input.targetType, targetId: input.targetId ?? null, metadata: { ...planLimitResponse(input.limitName, input.currentUsage, input.maxAllowed), plan: "FREE" } } });
}
export async function getOrganizationPlanUsage(tx: Tx, organizationId: string) {
 const now = new Date();
 const [subscription, monthlyElections, activeElections, memberAdmins, pendingAdmins, elections] = await Promise.all([
  tx.subscription.findUnique({ where: { organizationId }, select: { plan: true } }),
  tx.election.count({ where: { organizationId, createdAt: { gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()+1, 1)) } } }),
  tx.election.count({ where: { organizationId, status: "ACTIVE" } }),
  tx.membership.count({ where: { organizationId, status: "ACTIVE", role: { in: ["OWNER", "ADMIN", "ELECTION_OFFICER"] } } }),
  tx.invitation.count({ where: { organizationId, status: "PENDING", expiresAt: { gt: now }, role: { in: ["ADMIN", "ELECTION_OFFICER"] } } }),
  tx.election.findMany({ where: { organizationId }, select: { id: true, title: true, status: true, _count: { select: { eligibilities: true, positions: true } }, positions: { select: { _count: { select: { candidates: true } } } } }, orderBy: { createdAt: "desc" } }),
 ]);
 const plan = (subscription?.plan ?? "FREE") as keyof typeof PLAN_LIMITS;
 return { plan, limits: PLAN_LIMITS[plan], usage: { electionsPerCalendarMonth: monthlyElections, activeElections, adminAccountsPerOrganization: memberAdmins + pendingAdmins, elections: elections.map(e => ({ electionId: e.id, title: e.title, status: e.status, votersPerElection: e._count.eligibilities, positionsPerElection: e._count.positions, candidatesPerElection: e.positions.reduce((n,p)=>n+p._count.candidates,0) })) }, message: "Contact us to increase your limits" };
}
