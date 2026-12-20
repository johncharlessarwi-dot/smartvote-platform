import { createHash, randomBytes } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { prisma } from "./db";
import { PLAN_LIMITS } from "../config/plans";
import { planLimitResponse, recordPlanLimitBlock, wouldExceedPlanLimit } from "./plan-limits";
import { hashPassword, validatePasswordPolicy } from "./password";
import { buildInvitationEmail, emailDeliveryConfigured, sendTransactionalEmail } from "./mailer";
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

const managers = ["OWNER", "ADMIN"] as const;
const inviteRoles = ["ADMIN", "ELECTION_OFFICER", "AUDITOR", "VOTER", "CANDIDATE"] as const;
const INVITATION_TTL_MS = 72 * 60 * 60 * 1000;

class InvitationError extends Error {
  constructor(readonly code: "CONFLICT" | "FORBIDDEN" | "NOT_FOUND" | "EXPIRED" | "PLAN_LIMIT_EXCEEDED", message: string) {
    super(message);
  }
}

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

function organizationId(req: Request): string {
  return (req as AuthenticatedRequest).authContext!.activeOrganizationId;
}

function userId(req: Request): string {
  return (req as AuthenticatedRequest).authContext!.userId;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

router.get(
  "/tenant/members",
  requireSession,
  requireTenantRole(...managers),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const members = await prisma.membership.findMany({
        where: { organizationId: organizationId(req) },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          role: true,
          status: true,
          createdAt: true,
          user: { select: { id: true, fullName: true, email: true, emailVerifiedAt: true } },
        },
      });
      res.json({ members });
    } catch {
      res.status(503).json({ error: "Organization members are temporarily unavailable." });
    }
  },
);

router.patch(
  "/tenant/members/:userId",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...managers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    if (!body || Object.keys(body).length === 0 || Object.keys(body).some((key) => !["role", "status"].includes(key))) {
      res.status(400).json({ error: "Provide a valid role and/or membership status." });
      return;
    }

    const nextRole = body.role;
    const nextStatus = body.status;
    if (nextRole === undefined && nextStatus === undefined) {
      res.status(400).json({ error: "At least one membership field must be provided." });
      return;
    }
    if (nextRole !== undefined && !inviteRoles.includes(nextRole as typeof inviteRoles[number])) {
      res.status(400).json({ error: "The requested membership role is not assignable." });
      return;
    }
    if (nextStatus !== undefined && nextStatus !== "ACTIVE" && nextStatus !== "SUSPENDED") {
      res.status(400).json({ error: "Membership status must be ACTIVE or SUSPENDED." });
      return;
    }

    try {
      const existing = await prisma.membership.findFirst({
        where: { userId: routeParam(req, "userId"), organizationId: organizationId(req) },
        select: { id: true, userId: true, role: true, status: true },
      });
      if (!existing) {
        res.status(404).json({ error: "Organization member not found." });
        return;
      }

      const actorRole = req.tenantRole;
      if (existing.role === "OWNER") {
        res.status(409).json({ error: "The OWNER membership is protected; use a dedicated ownership-transfer workflow." });
        return;
      }
      if (actorRole !== "OWNER" && (existing.role === "ADMIN" || nextRole === "ADMIN")) {
        res.status(403).json({ error: "Only the organization OWNER can manage ADMIN memberships." });
        return;
      }
      if (existing.userId === userId(req) && nextStatus === "SUSPENDED") {
        res.status(409).json({ error: "You cannot suspend your own active membership." });
        return;
      }

      const data: { role?: typeof inviteRoles[number]; status?: "ACTIVE" | "SUSPENDED" } = {};
      if (nextRole !== undefined) data.role = nextRole as typeof inviteRoles[number];
      if (nextStatus !== undefined) data.status = nextStatus as "ACTIVE" | "SUSPENDED";

      const member = await prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT 1 FROM "Organization" WHERE "id" = ${organizationId(req)} FOR UPDATE`;
        if ((nextRole === "ADMIN" || nextRole === "ELECTION_OFFICER") && existing.role !== "ADMIN" && existing.role !== "ELECTION_OFFICER") {
          const currentUsage = await transaction.membership.count({ where: { organizationId: organizationId(req), status: "ACTIVE", role: { in: ["OWNER", "ADMIN", "ELECTION_OFFICER"] } } });
          const pending = await transaction.invitation.count({ where: { organizationId: organizationId(req), status: "PENDING", expiresAt: { gt: new Date() }, role: { in: ["ADMIN", "ELECTION_OFFICER"] } } });
          if (wouldExceedPlanLimit("adminAccountsPerOrganization", currentUsage + pending)) {
            await recordPlanLimitBlock(transaction, { organizationId: organizationId(req), userId: userId(req), limitName: "adminAccountsPerOrganization", currentUsage: currentUsage + pending, maxAllowed: PLAN_LIMITS.FREE.adminAccountsPerOrganization, targetType: "Membership", targetId: existing.id });
            return { planLimit: planLimitResponse("adminAccountsPerOrganization", currentUsage + pending, PLAN_LIMITS.FREE.adminAccountsPerOrganization) };
          }
        }
        const updated = await transaction.membership.update({
          where: { id: existing.id },
          data,
          select: {
            id: true,
            role: true,
            status: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        });
        if (data.status === "SUSPENDED") {
          await transaction.session.updateMany({
            where: { userId: existing.userId, activeOrganizationId: organizationId(req), revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "MEMBERSHIP_UPDATED",
            targetType: "Membership",
            targetId: updated.id,
            metadata: { memberUserId: updated.user.id, role: updated.role, status: updated.status },
          },
        });
        return { member: updated };
      });
      if ("planLimit" in member) { res.status(403).json(member.planLimit); return; }
      res.json({ member: member.member });
    } catch {
      res.status(503).json({ error: "Organization membership could not be updated. Please retry." });
    }
  },
);

router.get(
  "/tenant/invitations",
  requireSession,
  requireTenantRole(...managers),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const now = new Date();
      await prisma.invitation.updateMany({
        where: { organizationId: organizationId(req), status: "PENDING", expiresAt: { lte: now } },
        data: { status: "EXPIRED" },
      });
      const invitations = await prisma.invitation.findMany({
        where: { organizationId: organizationId(req) },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          expiresAt: true,
          acceptedAt: true,
          revokedAt: true,
          createdAt: true,
          invitedBy: { select: { fullName: true } },
          acceptedBy: { select: { fullName: true } },
        },
      });
      res.json({ invitations });
    } catch {
      res.status(503).json({ error: "Organization invitations are temporarily unavailable." });
    }
  },
);

router.post(
  "/tenant/invitations",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...managers),
  async (req: AuthenticatedRequest, res: Response) => {
    const body = bodyRecord(req.body);
    if (!body || !validEmail(body.email) || typeof body.role !== "string" || !inviteRoles.includes(body.role as typeof inviteRoles[number])) {
      res.status(400).json({ error: "Provide a valid email address and assignable organization role." });
      return;
    }
    if (body.role === "ADMIN" && req.tenantRole !== "OWNER") {
      res.status(403).json({ error: "Only the organization OWNER can invite another ADMIN." });
      return;
    }

    const email = body.email.trim().toLowerCase();
    const role = body.role as typeof inviteRoles[number];
    const deliveryConfigured = emailDeliveryConfigured();
    if (!deliveryConfigured && process.env.NODE_ENV === "production") {
      res.status(503).json({ error: "Invitation email is unavailable until Resend, EMAIL_FROM and an HTTPS APP_URL are configured." });
      return;
    }
    const token = randomBytes(32).toString("base64url");
    const tokenHash = sha256(token);
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    try {
      const invitation = await prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT 1 FROM "Organization" WHERE "id" = ${organizationId(req)} FOR UPDATE`;
        await transaction.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext(${organizationId(req)}), hashtext(${email}))) AS advisory_lock`;

        if (role === "ADMIN" || role === "ELECTION_OFFICER") {
          const members = await transaction.membership.count({ where: { organizationId: organizationId(req), status: "ACTIVE", role: { in: ["OWNER", "ADMIN", "ELECTION_OFFICER"] } } });
          const pending = await transaction.invitation.count({ where: { organizationId: organizationId(req), status: "PENDING", expiresAt: { gt: new Date() }, role: { in: ["ADMIN", "ELECTION_OFFICER"] } } });
          if (wouldExceedPlanLimit("adminAccountsPerOrganization", members + pending)) {
            await recordPlanLimitBlock(transaction, { organizationId: organizationId(req), userId: userId(req), limitName: "adminAccountsPerOrganization", currentUsage: members + pending, maxAllowed: PLAN_LIMITS.FREE.adminAccountsPerOrganization, targetType: "Invitation" });
            throw new InvitationError("PLAN_LIMIT_EXCEEDED", JSON.stringify(planLimitResponse("adminAccountsPerOrganization", members + pending, PLAN_LIMITS.FREE.adminAccountsPerOrganization)));
          }
        }
        const existingUser = await transaction.user.findUnique({
          where: { email },
          select: { id: true, disabledAt: true },
        });
        if (existingUser?.disabledAt) {
          throw new InvitationError("FORBIDDEN", "This account is disabled and cannot be invited.");
        }
        if (existingUser) {
          const existingMembership = await transaction.membership.findUnique({
            where: { userId_organizationId: { userId: existingUser.id, organizationId: organizationId(req) } },
            select: { id: true },
          });
          if (existingMembership) {
            throw new InvitationError("CONFLICT", "This account already has a membership in the organization.");
          }
        }

        const pending = await transaction.invitation.findFirst({
          where: {
            organizationId: organizationId(req),
            email,
            status: "PENDING",
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
        });
        if (pending) {
          throw new InvitationError("CONFLICT", "A pending invitation already exists for this email.");
        }

        const created = await transaction.invitation.create({
          data: {
            organizationId: organizationId(req),
            email,
            role,
            tokenHash,
            expiresAt,
            invitedById: userId(req),
          },
          select: {
            id: true,
            email: true,
            role: true,
            expiresAt: true,
            organization: { select: { name: true } },
          },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "MEMBER_INVITED",
            targetType: "Invitation",
            targetId: created.id,
            metadata: { email: created.email, role: created.role },
          },
        });
        return { invitation: created, organizationName: created.organization.name };
      });

      if (deliveryConfigured) {
        try {
          await sendTransactionalEmail(buildInvitationEmail(email, token, invitation.organizationName, role));
        } catch {
          await prisma.$transaction(async (transaction) => {
            await transaction.invitation.updateMany({
              where: { id: invitation.invitation.id, status: "PENDING" },
              data: { status: "REVOKED", revokedAt: new Date() },
            });
            await transaction.auditLog.create({
              data: {
                organizationId: organizationId(req),
                userId: userId(req),
                action: "INVITATION_DELIVERY_FAILED",
                targetType: "Invitation",
                targetId: invitation.invitation.id,
                metadata: { email, role },
              },
            });
          }).catch(() => undefined);
          res.status(503).json({ error: "Invitation email could not be delivered. The pending invitation was revoked; please retry." });
          return;
        }

        res.status(201).json({
          invitation: invitation.invitation,
          delivery: "EMAIL_SENT",
          message: "Invitation email sent. The secure acceptance link expires in 72 hours and can only be used once.",
        });
        return;
      }

      res.status(201).json({
        invitation: invitation.invitation,
        token,
        delivery: "MANUAL_SECURE_SHARE",
        message: "Email is not configured in development. Copy this one-time token and share it through a secure channel; it will not be shown again.",
      });
    } catch (error) {
      if (error instanceof InvitationError) {
        if (error.code === "PLAN_LIMIT_EXCEEDED") {
          const limit = JSON.parse(error.message) as ReturnType<typeof planLimitResponse>;
          await prisma.auditLog.create({ data: { organizationId: organizationId(req), userId: userId(req), action: "PLAN_LIMIT_EXCEEDED", targetType: "Invitation", metadata: { ...limit, plan: "FREE" } } }).catch(() => undefined);
          res.status(403).json(limit); return;
        }
        const status = error.code === "FORBIDDEN" ? 403 : error.code === "CONFLICT" ? 409 : 400;
        res.status(status).json({ error: error.message });
        return;
      }
      res.status(503).json({ error: "Invitation could not be created. Please retry." });
    }
  },
);

router.patch(
  "/tenant/invitations/:invitationId/revoke",
  requireTrustedOrigin,
  requireSession,
  requireTenantRole(...managers),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const invitation = await prisma.invitation.findFirst({
        where: {
          id: routeParam(req, "invitationId"),
          organizationId: organizationId(req),
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        select: { id: true, email: true, role: true },
      });
      if (!invitation) {
        res.status(404).json({ error: "Pending invitation not found." });
        return;
      }

      const revoked = await prisma.$transaction(async (transaction) => {
        const updated = await transaction.invitation.update({
          where: { id: invitation.id },
          data: { status: "REVOKED", revokedAt: new Date() },
          select: { id: true, email: true, role: true, status: true, revokedAt: true },
        });
        await transaction.auditLog.create({
          data: {
            organizationId: organizationId(req),
            userId: userId(req),
            action: "INVITATION_REVOKED",
            targetType: "Invitation",
            targetId: updated.id,
            metadata: { email: updated.email, role: updated.role },
          },
        });
        return updated;
      });
      res.json({ invitation: revoked });
    } catch {
      res.status(503).json({ error: "Invitation could not be revoked. Please retry." });
    }
  },
);

router.post("/invitations/accept", requireTrustedOrigin, async (req: Request, res: Response) => {
  const body = bodyRecord(req.body);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    res.status(400).json({ error: "A valid invitation token is required." });
    return;
  }

  const tokenHash = sha256(token);
  let invitation;
  try {
    invitation = await prisma.invitation.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
        organizationId: true,
        organization: { select: { id: true, name: true, slug: true, status: true } },
      },
    });
  } catch {
    res.status(503).json({ error: "Invitation service is temporarily unavailable." });
    return;
  }

  if (!invitation) {
    res.status(404).json({ error: "Invitation token is invalid." });
    return;
  }
  if (invitation.status !== "PENDING") {
    res.status(409).json({ error: "This invitation has already been used or revoked." });
    return;
  }
  if (invitation.expiresAt <= new Date()) {
    await prisma.invitation.updateMany({ where: { id: invitation.id, status: "PENDING" }, data: { status: "EXPIRED" } }).catch(() => undefined);
    res.status(410).json({ error: "This invitation has expired. Ask the organization administrator for a new invitation." });
    return;
  }
  if (invitation.organization.status !== "ACTIVE") {
    res.status(403).json({ error: "This organization is not accepting invitations." });
    return;
  }

  try {
    const accepted = await prisma.$transaction(async (transaction) => {
      const current = await transaction.invitation.findFirst({
        where: {
          id: invitation.id,
          status: "PENDING",
          expiresAt: { gt: new Date() },
          organization: { is: { status: "ACTIVE" } },
        },
        select: { id: true, email: true, role: true, organizationId: true },
      });
      if (!current) throw new InvitationError("EXPIRED", "This invitation is no longer available.");
      if (current.role === "ADMIN" || current.role === "ELECTION_OFFICER") {
        await transaction.$queryRaw`SELECT 1 FROM "Organization" WHERE "id" = ${current.organizationId} FOR UPDATE`;
        const currentUsage = await transaction.membership.count({ where: { organizationId: current.organizationId, status: "ACTIVE", role: { in: ["OWNER", "ADMIN", "ELECTION_OFFICER"] } } });
        if (wouldExceedPlanLimit("adminAccountsPerOrganization", currentUsage)) {
          await recordPlanLimitBlock(transaction, { organizationId: current.organizationId, userId: null as unknown as string, limitName: "adminAccountsPerOrganization", currentUsage, maxAllowed: PLAN_LIMITS.FREE.adminAccountsPerOrganization, targetType: "Invitation", targetId: current.id });
          return { planLimit: planLimitResponse("adminAccountsPerOrganization", currentUsage, PLAN_LIMITS.FREE.adminAccountsPerOrganization) };
        }
      }

      let account = await transaction.user.findUnique({
        where: { email: current.email },
        select: { id: true, fullName: true, emailVerifiedAt: true, disabledAt: true },
      });
      if (account?.disabledAt) {
        throw new InvitationError("FORBIDDEN", "This account is disabled and cannot accept invitations.");
      }

      let passwordHash: string | undefined;
      let fullName: string | undefined;
      if (!account || !account.emailVerifiedAt) {
        fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
        const password = typeof body?.password === "string" ? body.password : "";
        if (fullName.length < 2 || fullName.length > 120 || !validatePasswordPolicy(password)) {
          throw new InvitationError("CONFLICT", "New accounts require a full name and a password of 12–256 characters.");
        }
        passwordHash = await hashPassword(password);
      }

      if (!account) {
        account = await transaction.user.create({
          data: {
            fullName: fullName!,
            email: current.email,
            passwordHash: passwordHash!,
            emailVerifiedAt: new Date(),
          },
          select: { id: true, fullName: true, emailVerifiedAt: true, disabledAt: true },
        });
      } else if (!account.emailVerifiedAt) {
        account = await transaction.user.update({
          where: { id: account.id },
          data: { fullName: fullName!, passwordHash: passwordHash!, emailVerifiedAt: new Date() },
          select: { id: true, fullName: true, emailVerifiedAt: true, disabledAt: true },
        });
      }

      const existingMembership = await transaction.membership.findUnique({
        where: { userId_organizationId: { userId: account.id, organizationId: current.organizationId } },
        select: { id: true, status: true },
      });
      if (existingMembership?.status === "ACTIVE") {
        throw new InvitationError("CONFLICT", "This account is already an active member of the organization.");
      }

      if (existingMembership) {
        await transaction.membership.update({
          where: { id: existingMembership.id },
          data: { role: current.role, status: "ACTIVE" },
        });
      } else {
        await transaction.membership.create({
          data: { userId: account.id, organizationId: current.organizationId, role: current.role, status: "ACTIVE" },
        });
      }

      const claimed = await transaction.invitation.updateMany({
        where: { id: current.id, status: "PENDING", expiresAt: { gt: new Date() } },
        data: { status: "ACCEPTED", acceptedAt: new Date(), acceptedById: account.id },
      });
      if (claimed.count !== 1) {
        throw new InvitationError("CONFLICT", "This invitation has already been accepted or revoked.");
      }

      await transaction.auditLog.create({
        data: {
          organizationId: current.organizationId,
          userId: account.id,
          action: "INVITATION_ACCEPTED",
          targetType: "Invitation",
          targetId: current.id,
          metadata: { email: current.email, role: current.role },
        },
      });
      return {
        user: { id: account.id, fullName: account.fullName, email: current.email },
        organization: invitation.organization,
        role: current.role,
      };
    });

    if ("planLimit" in accepted) { res.status(403).json(accepted.planLimit); return; }
    res.status(200).json({
      accepted: true,
      ...accepted,
      message: "Invitation accepted. Sign in with your organization slug and account credentials.",
    });
  } catch (error) {
    if (error instanceof InvitationError) {
      const status = error.code === "FORBIDDEN" ? 403 : error.code === "EXPIRED" ? 410 : 409;
      res.status(status).json({ error: error.message });
      return;
    }
    if (isUniqueConstraintError(error)) {
      res.status(409).json({ error: "This account or membership already exists. Sign in and ask the organization owner to review the membership." });
      return;
    }
    res.status(503).json({ error: "Invitation acceptance could not be completed. Please retry." });
  }
});

export { router as invitationRouter };
