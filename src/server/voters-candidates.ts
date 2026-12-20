import { Router, type Request, type Response } from "express";
import { prisma } from "./db";
import { PLAN_LIMITS } from "../config/plans";
import { planLimitResponse, recordPlanLimitBlock, wouldExceedPlanLimit } from "./plan-limits";
import {
  requireSession,
  requireTenantRole,
  requireTrustedOrigin,
  type AuthenticatedRequest,
} from "./auth";

const router = Router();
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const electionManagers = ["OWNER", "ADMIN", "ELECTION_OFFICER"] as const;

function bodyRecord(body: unknown): Record<string, unknown> | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

function routeParam(req: Request, key: string): string {
  const value = req.params[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

function electionId(req: Request): string {
  return routeParam(req, "electionId");
}

function organizationId(req: Request): string {
  return (req as AuthenticatedRequest).authContext!.activeOrganizationId;
}

function userId(req: Request): string {
  return (req as AuthenticatedRequest).authContext!.userId;
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

router.get(
  "/tenant/elections/:electionId/voters",
  requireSession,
  requireTenantRole(...electionManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const election = await prisma.election.findFirst({
        where: { id: electionId(req), organizationId: organizationId(req), status: "DRAFT" },
        select: { id: true },
      });
      if (!election) {
        res.status(404).json({ error: "Draft election not found in the active organization." });
        return;
      }

      const voters = await prisma.voterEligibility.findMany({
        where: { electionId: election.id },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          status: true,
          createdAt: true,
          user: { select: { id: true, fullName: true, email: true } },
        },
      });
      res.json({ voters });
    } catch {
      res.status(503).json({ error: "Voter eligibility records are temporarily unavailable." });
    }
  },
);

router.post(
  "/tenant/elections/:electionId/voters/import",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...electionManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    if (!body || !Array.isArray(body.emails) || body.emails.length < 1 || body.emails.length > 500) {
      res.status(400).json({ error: "Provide between 1 and 500 voter email addresses." });
      return;
    }

    const emails = [...new Set(body.emails.map((value) =>
      typeof value === "string" ? value.trim().toLowerCase() : "",
    ))];
    if (emails.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) {
      res.status(400).json({ error: "Every voter email address must be valid." });
      return;
    }

    try {
      const election = await prisma.election.findFirst({
        where: { id: electionId(req), organizationId: organizationId(req) },
        select: { id: true, status: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }
      if (election.status !== "DRAFT") {
        res.status(409).json({ error: "Voter eligibility can only be changed while the election is a draft." });
        return;
      }

      const memberships = await prisma.membership.findMany({
        where: {
          organizationId: organizationId(req),
          status: "ACTIVE",
          role: { in: ["VOTER", "CANDIDATE"] },
          user: { is: { email: { in: emails }, disabledAt: null } },
        },
        select: { userId: true, user: { select: { email: true } } },
      });
      const matchedEmails = new Set(memberships.map((membership) => membership.user.email));
      const unmatchedEmails = emails.filter((email) => !matchedEmails.has(email));

      const voters = await prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT 1 FROM "Election" WHERE "id" = ${election.id} FOR UPDATE`;
        const currentUsage = await transaction.voterEligibility.count({ where: { electionId: election.id } });
        const existing = await transaction.voterEligibility.findMany({ where: { electionId: election.id }, select: { userId: true } });
        const known = new Set(existing.map((row) => row.userId));
        const additional = memberships.filter((membership) => !known.has(membership.userId)).length;
        if (wouldExceedPlanLimit("votersPerElection", currentUsage, additional)) {
          await recordPlanLimitBlock(transaction, { organizationId: organizationId(req), userId: userId(req), limitName: "votersPerElection", currentUsage, maxAllowed: PLAN_LIMITS.FREE.votersPerElection, targetType: "Election", targetId: election.id });
          return { planLimit: planLimitResponse("votersPerElection", currentUsage, PLAN_LIMITS.FREE.votersPerElection) };
        }
        const records = await Promise.all(memberships.map((membership) =>
          transaction.voterEligibility.upsert({
            where: { electionId_userId: { electionId: election.id, userId: membership.userId } },
            create: { electionId: election.id, userId: membership.userId, status: "ELIGIBLE" },
            update: { status: "ELIGIBLE" },
            select: { id: true, userId: true, status: true },
          }),
        ));
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "ELECTION_VOTERS_IMPORTED",
            targetType: "Election",
            targetId: election.id,
            metadata: { submittedCount: emails.length, matchedCount: records.length, unmatchedCount: unmatchedEmails.length },
          },
        });
        return { records };
      });
      if ("planLimit" in voters) { res.status(403).json(voters.planLimit); return; }
      res.status(200).json({ importedCount: voters.records.length, unmatchedEmails, voters: voters.records });
    } catch {
      res.status(503).json({ error: "Voter eligibility import failed. Please retry." });
    }
  },
);

router.patch(
  "/tenant/elections/:electionId/voters/:voterId",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...electionManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    const status = body?.status;
    if (status !== "ELIGIBLE" && status !== "SUSPENDED" && status !== "REVOKED") {
      res.status(400).json({ error: "Voter status must be ELIGIBLE, SUSPENDED or REVOKED." });
      return;
    }

    try {
      const election = await prisma.election.findFirst({
        where: { id: electionId(req), organizationId: organizationId(req) },
        select: { id: true, status: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }
      if (election.status !== "DRAFT") {
        res.status(409).json({ error: "Voter eligibility can only be changed while the election is a draft." });
        return;
      }

      const existing = await prisma.voterEligibility.findUnique({
        where: { electionId_userId: { electionId: election.id, userId: routeParam(req, "voterId") } },
        select: { id: true },
      });
      if (!existing) {
        res.status(404).json({ error: "Voter eligibility record not found." });
        return;
      }

      const voter = await prisma.$transaction(async (transaction) => {
        const updated = await transaction.voterEligibility.update({
          where: { id: existing.id },
          data: { status },
          select: { id: true, userId: true, status: true },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "ELECTION_VOTER_STATUS_UPDATED",
            targetType: "VoterEligibility",
            targetId: updated.id,
            metadata: { electionId: election.id, voterId: updated.userId, status },
          },
        });
        return updated;
      });
      res.json({ voter });
    } catch {
      res.status(503).json({ error: "Voter eligibility could not be updated. Please retry." });
    }
  },
);

router.post(
  "/tenant/elections/:electionId/positions/:positionId/candidates",
  requireTrustedOrigin,
  requireSession,
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    if (!body || (body.manifesto !== undefined && (
      typeof body.manifesto !== "string" || body.manifesto.length > 3_000
    ))) {
      res.status(400).json({ error: "Candidate manifesto must be a string of at most 3,000 characters." });
      return;
    }

    try {
      const membership = await prisma.membership.findFirst({
        where: {
          userId: userId(req),
          organizationId: organizationId(req),
          status: "ACTIVE",
          role: { in: ["VOTER", "CANDIDATE"] },
        },
        select: { id: true },
      });
      if (!membership) {
        res.status(403).json({ error: "Only active voter or candidate members may submit a nomination." });
        return;
      }

      const election = await prisma.election.findFirst({
        where: { id: electionId(req), organizationId: organizationId(req) },
        select: { id: true, status: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }
      if (election.status !== "DRAFT") {
        res.status(409).json({ error: "Candidate applications are closed for this election." });
        return;
      }

      const position = await prisma.position.findFirst({
        where: { id: routeParam(req, "positionId"), electionId: election.id },
        select: { id: true },
      });
      if (!position) {
        res.status(404).json({ error: "Position not found in this election." });
        return;
      }

      const candidate = await prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT 1 FROM "Election" WHERE "id" = ${election.id} FOR UPDATE`;
        const currentUsage = await transaction.candidate.count({ where: { position: { is: { electionId: election.id } } } });
        if (wouldExceedPlanLimit("candidatesPerElection", currentUsage)) {
          await recordPlanLimitBlock(transaction, { organizationId: organizationId(req), userId: userId(req), limitName: "candidatesPerElection", currentUsage, maxAllowed: PLAN_LIMITS.FREE.candidatesPerElection, targetType: "Election", targetId: election.id });
          return { planLimit: planLimitResponse("candidatesPerElection", currentUsage, PLAN_LIMITS.FREE.candidatesPerElection) };
        }
        const created = await transaction.candidate.create({
          data: {
            positionId: position.id,
            userId: userId(req),
            manifesto: typeof body.manifesto === "string" ? body.manifesto.trim() : null,
            status: "PENDING",
          },
          select: { id: true, positionId: true, userId: true, manifesto: true, status: true, createdAt: true },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "CANDIDATE_APPLICATION_SUBMITTED",
            targetType: "Candidate",
            targetId: created.id,
            metadata: { electionId: election.id, positionId: position.id },
          },
        });
        return { candidate: created };
      });
      if ("planLimit" in candidate) { res.status(403).json(candidate.planLimit); return; }
      res.status(201).json({ candidate: candidate.candidate });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        res.status(409).json({ error: "You have already applied for this position." });
        return;
      }
      res.status(503).json({ error: "Candidate application could not be submitted. Please retry." });
    }
  },
);

router.get(
  "/tenant/elections/:electionId/candidates",
  requireSession,
  requireTenantRole(...electionManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const election = await prisma.election.findFirst({
        where: { id: electionId(req), organizationId: organizationId(req) },
        select: { id: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }

      const candidates = await prisma.candidate.findMany({
        where: { position: { is: { electionId: election.id } } },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          manifesto: true,
          status: true,
          createdAt: true,
          reviewedAt: true,
          position: { select: { id: true, name: true } },
          user: { select: { id: true, fullName: true, email: true } },
        },
      });
      res.json({ candidates });
    } catch {
      res.status(503).json({ error: "Candidate records are temporarily unavailable." });
    }
  },
);

router.patch(
  "/tenant/elections/:electionId/candidates/:candidateId",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...electionManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    const status = body?.status;
    if (status !== "APPROVED" && status !== "REJECTED") {
      res.status(400).json({ error: "Candidate status must be APPROVED or REJECTED." });
      return;
    }

    try {
      const election = await prisma.election.findFirst({
        where: { id: electionId(req), organizationId: organizationId(req) },
        select: { id: true, status: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }
      if (election.status !== "DRAFT") {
        res.status(409).json({ error: "Candidate review is locked after the draft stage." });
        return;
      }

      const candidate = await prisma.candidate.findFirst({
        where: {
          id: routeParam(req, "candidateId"),
          position: { is: { electionId: election.id } },
        },
        select: { id: true },
      });
      if (!candidate) {
        res.status(404).json({ error: "Candidate application not found in this election." });
        return;
      }

      const updated = await prisma.$transaction(async (transaction) => {
        const record = await transaction.candidate.update({
          where: { id: candidate.id },
          data: { status, reviewedAt: new Date(), reviewedById: userId(req) },
          select: { id: true, status: true, reviewedAt: true, reviewedById: true },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "CANDIDATE_APPLICATION_REVIEWED",
            targetType: "Candidate",
            targetId: record.id,
            metadata: { electionId: election.id, status },
          },
        });
        return record;
      });
      res.json({ candidate: updated });
    } catch {
      res.status(503).json({ error: "Candidate application could not be reviewed. Please retry." });
    }
  },
);

export { router as voterCandidateRouter };
