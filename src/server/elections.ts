import { Router, type Request, type Response } from "express";
import { prisma } from "./db";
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

function parseDate(value: unknown): { valid: boolean; value: Date | null } {
  if (value === null || value === "") return { valid: true, value: null };
  if (typeof value !== "string" || value.length > 64 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return { valid: false, value: null };
  }
  const datePart = value.slice(0, 10);
  const calendarDate = new Date(`${datePart}T00:00:00.000Z`);
  if (Number.isNaN(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== datePart) {
    return { valid: false, value: null };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { valid: false, value: null };
  return { valid: true, value: date };
}

function validDescription(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && value.length <= 2_000);
}

function requestedElectionId(req: Request): string {
  const value = req.params.electionId;
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

function organizationId(req: Request): string {
  return (req as AuthenticatedRequest).authContext!.activeOrganizationId;
}

function userId(req: Request): string {
  return (req as AuthenticatedRequest).authContext!.userId;
}

router.get("/tenant/elections", requireSession, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const elections = await prisma.election.findMany({
      where: { organizationId: organizationId(req) },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        startsAt: true,
        endsAt: true,
        createdAt: true,
        updatedAt: true,
        positions: {
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true },
        },
        _count: { select: { positions: true } },
      },
    });
    res.setHeader("Cache-Control", "no-store");
    res.json({ elections });
  } catch {
    res.status(503).json({ error: "Election records are temporarily unavailable." });
  }
});

router.post(
  "/tenant/elections",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...electionManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    if (!body) {
      res.status(400).json({ error: "A valid election request body is required." });
      return;
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (title.length < 3 || title.length > 120) {
      res.status(400).json({ error: "Election title must contain 3–120 characters." });
      return;
    }
    if (body.description !== undefined && !validDescription(body.description)) {
      res.status(400).json({ error: "Election description must be at most 2,000 characters." });
      return;
    }

    const startsAt = body.startsAt === undefined ? { valid: true, value: null } : parseDate(body.startsAt);
    const endsAt = body.endsAt === undefined ? { valid: true, value: null } : parseDate(body.endsAt);
    if (!startsAt.valid || !endsAt.valid) {
      res.status(400).json({ error: "Election dates must be valid ISO date values." });
      return;
    }
    if (startsAt.value && endsAt.value && startsAt.value >= endsAt.value) {
      res.status(400).json({ error: "Election end date must be later than its start date." });
      return;
    }

    try {
      const election = await prisma.$transaction(async (transaction) => {
        const created = await transaction.election.create({
          data: {
            organizationId: organizationId(req),
            title,
            description: typeof body.description === "string" ? body.description.trim() : null,
            startsAt: startsAt.value,
            endsAt: endsAt.value,
            status: "DRAFT",
            createdById: userId(req),
          },
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            startsAt: true,
            endsAt: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "ELECTION_CREATED",
            targetType: "Election",
            targetId: created.id,
            metadata: { title: created.title },
          },
        });
        return created;
      });
      res.status(201).json({ election });
    } catch {
      res.status(503).json({ error: "Election could not be created. Please retry." });
    }
  },
);

router.get("/tenant/elections/:electionId", requireSession, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const election = await prisma.election.findFirst({
      where: { id: requestedElectionId(req), organizationId: organizationId(req) },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        startsAt: true,
        endsAt: true,
        createdAt: true,
        updatedAt: true,
        positions: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            description: true,
            createdAt: true,
            _count: { select: { candidates: true } },
          },
        },
      },
    });
    if (!election) {
      res.status(404).json({ error: "Election not found in the active organization." });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.json({ election });
  } catch {
    res.status(503).json({ error: "Election record is temporarily unavailable." });
  }
});

router.patch(
  "/tenant/elections/:electionId",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...electionManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    if (!body) {
      res.status(400).json({ error: "A valid election update body is required." });
      return;
    }
    const allowedFields = new Set(["title", "description", "startsAt", "endsAt"]);
    if (Object.keys(body).some((key) => !allowedFields.has(key)) || Object.keys(body).length === 0) {
      res.status(400).json({ error: "Only title, description, startsAt and endsAt can be updated." });
      return;
    }

    try {
      const existing = await prisma.election.findFirst({
        where: { id: requestedElectionId(req), organizationId: organizationId(req) },
      });
      if (!existing) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }
      if (existing.status !== "DRAFT") {
        res.status(409).json({ error: "Only draft elections can be edited." });
        return;
      }

      const data: {
        title?: string;
        description?: string | null;
        startsAt?: Date | null;
        endsAt?: Date | null;
      } = {};

      if (Object.prototype.hasOwnProperty.call(body, "title")) {
        const title = typeof body.title === "string" ? body.title.trim() : "";
        if (title.length < 3 || title.length > 120) {
          res.status(400).json({ error: "Election title must contain 3–120 characters." });
          return;
        }
        data.title = title;
      }
      if (Object.prototype.hasOwnProperty.call(body, "description")) {
        if (!validDescription(body.description)) {
          res.status(400).json({ error: "Election description must be at most 2,000 characters." });
          return;
        }
        data.description = typeof body.description === "string" ? body.description.trim() : null;
      }
      if (Object.prototype.hasOwnProperty.call(body, "startsAt")) {
        const parsed = parseDate(body.startsAt);
        if (!parsed.valid) {
          res.status(400).json({ error: "Election start date must be a valid ISO date value." });
          return;
        }
        data.startsAt = parsed.value;
      }
      if (Object.prototype.hasOwnProperty.call(body, "endsAt")) {
        const parsed = parseDate(body.endsAt);
        if (!parsed.valid) {
          res.status(400).json({ error: "Election end date must be a valid ISO date value." });
          return;
        }
        data.endsAt = parsed.value;
      }

      const nextStartsAt = Object.prototype.hasOwnProperty.call(data, "startsAt") ? data.startsAt : existing.startsAt;
      const nextEndsAt = Object.prototype.hasOwnProperty.call(data, "endsAt") ? data.endsAt : existing.endsAt;
      if (nextStartsAt && nextEndsAt && nextStartsAt >= nextEndsAt) {
        res.status(400).json({ error: "Election end date must be later than its start date." });
        return;
      }

      const election = await prisma.$transaction(async (transaction) => {
        const updated = await transaction.election.update({
          where: { id: existing.id },
          data,
          select: {
            id: true,
            title: true,
            description: true,
            status: true,
            startsAt: true,
            endsAt: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "ELECTION_UPDATED",
            targetType: "Election",
            targetId: updated.id,
            metadata: { changedFields: Object.keys(data) },
          },
        });
        return updated;
      });
      res.json({ election });
    } catch {
      res.status(503).json({ error: "Election could not be updated. Please retry." });
    }
  },
);

router.get("/tenant/elections/:electionId/positions", requireSession, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const election = await prisma.election.findFirst({
      where: { id: requestedElectionId(req), organizationId: organizationId(req) },
      select: { id: true },
    });
    if (!election) {
      res.status(404).json({ error: "Election not found in the active organization." });
      return;
    }

    const positions = await prisma.position.findMany({
      where: { electionId: election.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        createdAt: true,
        _count: { select: { candidates: true } },
      },
    });
    res.json({ positions });
  } catch {
    res.status(503).json({ error: "Election positions are temporarily unavailable." });
  }
});

router.post(
  "/tenant/elections/:electionId/positions",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...electionManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    if (!body) {
      res.status(400).json({ error: "A valid position request body is required." });
      return;
    }
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: "Position name must contain 2–80 characters." });
      return;
    }
    if (body?.description !== undefined && (
      body.description !== null &&
      (typeof body.description !== "string" || body.description.length > 500)
    )) {
      res.status(400).json({ error: "Position description must be at most 500 characters." });
      return;
    }

    try {
      const election = await prisma.election.findFirst({
        where: { id: requestedElectionId(req), organizationId: organizationId(req) },
        select: { id: true, status: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }
      if (election.status !== "DRAFT") {
        res.status(409).json({ error: "Positions can only be added to draft elections." });
        return;
      }

      const position = await prisma.$transaction(async (transaction) => {
        const created = await transaction.position.create({
          data: {
            electionId: election.id,
            name,
            description: typeof body.description === "string" ? body.description.trim() : null,
          },
          select: { id: true, name: true, description: true, createdAt: true },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "ELECTION_POSITION_CREATED",
            targetType: "Position",
            targetId: created.id,
            metadata: { electionId: election.id, name: created.name },
          },
        });
        return created;
      });
      res.status(201).json({ position });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
        res.status(409).json({ error: "A position with this name already exists in the election." });
        return;
      }
      res.status(503).json({ error: "Position could not be created. Please retry." });
    }
  },
);

export { router as electionRouter };
