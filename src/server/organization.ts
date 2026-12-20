import { Router, type Request, type Response } from "express";
import { prisma } from "./db";
import { getOrganizationPlanUsage } from "./plan-limits";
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

const organizationManagers = ["OWNER", "ADMIN"] as const;

function bodyRecord(body: unknown): Record<string, unknown> | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

function activeOrganizationId(req: Request): string {
  return (req as AuthenticatedRequest).authContext!.activeOrganizationId;
}

function actorUserId(req: Request): string {
  return (req as AuthenticatedRequest).authContext!.userId;
}

function validEmail(value: unknown): value is string {
  return typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseLogoUrl(value: unknown): { valid: boolean; value: string | null } {
  if (value === null || value === "") return { valid: true, value: null };
  if (typeof value !== "string" || value.length > 2_048) return { valid: false, value: null };
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      return { valid: false, value: null };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, value: null };
  }
}

router.get(
  "/tenant/plan-usage",
  requireSession,
  requireTenantRole(...organizationManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const usage = await prisma.$transaction((tx) => getOrganizationPlanUsage(tx, activeOrganizationId(req)));
      res.json(usage);
    } catch {
      res.status(503).json({ error: "Plan usage is temporarily unavailable." });
    }
  },
);

router.get(
  "/tenant/organization",
  requireSession,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { id: activeOrganizationId(req), status: "ACTIVE" },
        select: {
          id: true,
          name: true,
          slug: true,
          type: true,
          status: true,
          contactEmail: true,
          logoUrl: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!organization) {
        res.status(404).json({ error: "Active organization not found." });
        return;
      }
      res.json({ organization });
    } catch {
      res.status(503).json({ error: "Organization profile is temporarily unavailable." });
    }
  },
);

router.patch(
  "/tenant/organization",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...organizationManagers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    const allowedFields = ["name", "contactEmail", "logoUrl"];
    if (!body || Object.keys(body).length === 0 || Object.keys(body).some((key) => !allowedFields.includes(key))) {
      res.status(400).json({ error: "Only organization name, contact email and HTTPS logo URL may be updated." });
      return;
    }

    const data: { name?: string; contactEmail?: string; logoUrl?: string | null } = {};
    if (body.name !== undefined) {
      if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 120) {
        res.status(400).json({ error: "Organization name must contain 2–120 characters." });
        return;
      }
      data.name = body.name.trim();
    }
    if (body.contactEmail !== undefined) {
      if (!validEmail(body.contactEmail)) {
        res.status(400).json({ error: "Enter a valid organization contact email address." });
        return;
      }
      data.contactEmail = body.contactEmail.trim().toLowerCase();
    }
    if (body.logoUrl !== undefined) {
      const logo = parseLogoUrl(body.logoUrl);
      if (!logo.valid) {
        res.status(400).json({ error: "Logo URL must be a valid HTTPS URL without embedded credentials." });
        return;
      }
      data.logoUrl = logo.value;
    }

    try {
      const organization = await prisma.$transaction(async (transaction) => {
        const updated = await transaction.organization.update({
          where: { id: activeOrganizationId(req) },
          data,
          select: {
            id: true,
            name: true,
            slug: true,
            type: true,
            status: true,
            contactEmail: true,
            logoUrl: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: activeOrganizationId(req),
            userId: actorUserId(req),
            action: "ORGANIZATION_PROFILE_UPDATED",
            targetType: "Organization",
            targetId: updated.id,
            metadata: {
              updatedFields: Object.keys(data),
            },
          },
        });
        return updated;
      });
      res.json({ organization });
    } catch {
      res.status(503).json({ error: "Organization profile could not be saved. Please retry." });
    }
  },
);

export { router as organizationRouter };
