import {
  createHash,
  createHmac,
  createCipheriv,
  createDecipheriv,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { Router, type Request, type Response } from "express";
import { prisma } from "./db";
import { requireSession, requireTenantRole, requireTrustedOrigin, type AuthenticatedRequest } from "./auth";

const router = Router();
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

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

function auth(req: AuthenticatedRequest) {
  return req.authContext!;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function ballotKeys(): { encryption: Buffer; integrity: Buffer } | null {
  const encryption = process.env.BALLOT_ENCRYPTION_KEY?.trim() ?? "";
  const integrity = process.env.BALLOT_INTEGRITY_KEY?.trim() ?? "";
  if (!/^[a-fA-F0-9]{64}$/.test(encryption) || !/^[a-fA-F0-9]{64}$/.test(integrity)) return null;
  const encryptionKey = Buffer.from(encryption, "hex");
  const integrityKey = Buffer.from(integrity, "hex");
  if (encryptionKey.equals(integrityKey)) return null;
  return { encryption: encryptionKey, integrity: integrityKey };
}

export function encryptBallot(payload: unknown, electionId: string): { encryptedPayload: string; integrityDigest: string } | null {
  const keys = ballotKeys();
  if (!keys) return null;
  const iv = randomBytes(12);
  if (!electionId || electionId.length > 128) return null;
  const cipher = createCipheriv("aes-256-gcm", keys.encryption, iv);
  cipher.setAAD(Buffer.from(electionId, "utf8"));
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  const encryptedPayload = ["v1", iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
  const integrityDigest = createHmac("sha256", keys.integrity).update(electionId).update(".").update(encryptedPayload).digest("hex");
  return { encryptedPayload, integrityDigest };
}

export function decryptBallot(electionId: string, encryptedPayload: string, integrityDigest: string): unknown | null {
  try {
    const keys = ballotKeys();
    if (!keys || !/^[a-fA-F0-9]{64}$/.test(integrityDigest)) return null;
    if (!electionId || electionId.length > 128) return null;
    const expectedDigest = createHmac("sha256", keys.integrity).update(electionId).update(".").update(encryptedPayload).digest();
    const suppliedDigest = Buffer.from(integrityDigest, "hex");
    if (!timingSafeEqual(expectedDigest, suppliedDigest)) return null;

    const [version, ivValue, tagValue, ciphertextValue] = encryptedPayload.split(".");
    if (version !== "v1" || !ivValue || !tagValue || !ciphertextValue) return null;
    const iv = Buffer.from(ivValue, "base64url");
    const tag = Buffer.from(tagValue, "base64url");
    const ciphertext = Buffer.from(ciphertextValue, "base64url");
    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) return null;

    const decipher = createDecipheriv("aes-256-gcm", keys.encryption, iv);
    decipher.setAAD(Buffer.from(electionId, "utf8"));
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    return JSON.parse(plaintext) as unknown;
  } catch {
    return null;
  }
}

async function consumeBallotAttempt(userId: string, electionId: string, ip: string): Promise<boolean> {
  const keyHash = sha256("ballot:" + userId + ":" + electionId + ":" + ip);
  const resetAt = new Date(Date.now() + 15 * 60 * 1000);
  const sql = [
    'INSERT INTO "RateLimitBucket" ("keyHash", "count", "resetAt", "updatedAt")',
    'VALUES ($1, 1, $2, NOW())',
    'ON CONFLICT ("keyHash") DO UPDATE SET',
    '"count" = CASE WHEN "RateLimitBucket"."resetAt" <= NOW() THEN 1 ELSE "RateLimitBucket"."count" + 1 END,',
    '"resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= NOW() THEN EXCLUDED."resetAt" ELSE "RateLimitBucket"."resetAt" END,',
    '"updatedAt" = NOW() RETURNING "count"',
  ].join(" ");
  const rows = await prisma.$queryRawUnsafe<Array<{ count: number }>>(sql, keyHash, resetAt);
  return (rows[0]?.count ?? 11) <= 10;
}

function uniqueConstraint(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function synchronizeElectionStatus(electionId: string, organizationId: string): Promise<void> {
  const now = new Date();
  await prisma.election.updateMany({
    where: { id: electionId, organizationId, status: "SCHEDULED", endsAt: { lte: now } },
    data: { status: "COMPLETED" },
  });
  await prisma.election.updateMany({
    where: { id: electionId, organizationId, status: "SCHEDULED", startsAt: { lte: now }, endsAt: { gt: now } },
    data: { status: "ACTIVE" },
  });
  await prisma.election.updateMany({
    where: { id: electionId, organizationId, status: "ACTIVE", endsAt: { lte: now } },
    data: { status: "COMPLETED" },
  });
}

router.get(
  "/tenant/elections/:electionId/ballot",
  requireSession,
  async (req: AuthenticatedRequest, res: Response) => {
    const context = auth(req);
    const electionId = routeParam(req, "electionId");
    try {
      await synchronizeElectionStatus(electionId, context.activeOrganizationId);
      const election = await prisma.election.findFirst({
        where: { id: electionId, organizationId: context.activeOrganizationId },
        select: { id: true, title: true, status: true, startsAt: true, endsAt: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }

      const [membership, eligibility, participation, positions] = await Promise.all([
        prisma.membership.findFirst({
          where: {
            userId: context.userId,
            organizationId: context.activeOrganizationId,
            status: "ACTIVE",
            role: { in: ["VOTER", "CANDIDATE"] },
          },
          select: { id: true },
        }),
        prisma.voterEligibility.findUnique({
          where: { electionId_userId: { electionId, userId: context.userId } },
          select: { status: true },
        }),
        prisma.voterParticipation.findUnique({
          where: { electionId_userId: { electionId, userId: context.userId } },
          select: { participatedAt: true },
        }),
        prisma.position.findMany({
          where: { electionId },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            candidates: {
              where: { status: "APPROVED" },
              orderBy: { createdAt: "asc" },
              select: { id: true, user: { select: { fullName: true } } },
            },
          },
        }),
      ]);

      if (!membership || eligibility?.status !== "ELIGIBLE") {
        res.status(403).json({ error: "An eligible voter or candidate membership is required to view this ballot." });
        return;
      }

      const now = Date.now();
      const withinWindow = Boolean(
        election.startsAt && election.endsAt &&
        election.startsAt.getTime() <= now &&
        election.endsAt.getTime() > now,
      );
      res.json({
        election,
        hasVoted: Boolean(participation),
        participatedAt: participation?.participatedAt ?? null,
        canVote: !participation && election.status === "ACTIVE" && withinWindow,
        positions: positions.map((position) => ({
          id: position.id,
          name: position.name,
          candidates: position.candidates.map((candidate) => ({
            id: candidate.id,
            fullName: candidate.user.fullName,
          })),
        })),
      });
    } catch {
      res.status(503).json({ error: "Ballot details are temporarily unavailable." });
    }
  },
);

router.get(
  "/tenant/elections/:electionId/ballot-status",
  requireSession,
  async (req: AuthenticatedRequest, res: Response) => {
    const context = auth(req);
    const electionId = routeParam(req, "electionId");
    try {
      await synchronizeElectionStatus(electionId, context.activeOrganizationId);
      const election = await prisma.election.findFirst({
        where: { id: electionId, organizationId: context.activeOrganizationId },
        select: { id: true, status: true, startsAt: true, endsAt: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }
      const [eligibility, participation, membership] = await Promise.all([
        prisma.voterEligibility.findUnique({
          where: { electionId_userId: { electionId, userId: context.userId } },
          select: { status: true },
        }),
        prisma.voterParticipation.findUnique({
          where: { electionId_userId: { electionId, userId: context.userId } },
          select: { participatedAt: true },
        }),
        prisma.membership.findFirst({
          where: {
            userId: context.userId,
            organizationId: context.activeOrganizationId,
            status: "ACTIVE",
            role: { in: ["VOTER", "CANDIDATE"] },
          },
          select: { id: true },
        }),
      ]);
      const now = Date.now();
      const withinWindow = Boolean(
        election.startsAt && election.endsAt &&
        election.startsAt.getTime() <= now &&
        election.endsAt.getTime() > now,
      );
      const eligible = eligibility?.status === "ELIGIBLE" && Boolean(membership);
      res.json({
        eligible,
        hasVoted: Boolean(participation),
        participatedAt: participation?.participatedAt ?? null,
        canVote: eligible && !participation && election.status === "ACTIVE" && withinWindow,
      });
    } catch {
      res.status(503).json({ error: "Ballot status is temporarily unavailable." });
    }
  },
);

router.post(
  "/tenant/elections/:electionId/ballots",
  requireTrustedOrigin,
  requireSession,
  async (req: AuthenticatedRequest, res: Response) => {
    const context = auth(req);
    const electionId = routeParam(req, "electionId");
    const body = bodyRecord(req.body);
    if (!body || !Array.isArray(body.selections) || body.selections.length < 1 || body.selections.length > 100) {
      res.status(400).json({ error: "Provide one candidate selection for every election position." });
      return;
    }
    const selections: Array<{ positionId: string; candidateId: string }> = [];
    for (const value of body.selections) {
      const item = bodyRecord(value);
      if (
        !item ||
        typeof item.positionId !== "string" || item.positionId.length < 1 || item.positionId.length > 128 ||
        typeof item.candidateId !== "string" || item.candidateId.length < 1 || item.candidateId.length > 128
      ) {
        res.status(400).json({ error: "Every selection must contain a valid positionId and candidateId." });
        return;
      }
      selections.push({ positionId: item.positionId, candidateId: item.candidateId });
    }
    if (new Set(selections.map((item) => item.positionId)).size !== selections.length) {
      res.status(400).json({ error: "Only one candidate may be selected for each position." });
      return;
    }

    const encrypted = encryptBallot({ version: 1, selections }, electionId);
    if (!encrypted) {
      res.status(503).json({ error: "Ballot encryption is not configured. Contact the election administrator." });
      return;
    }

    try {
      if (!(await consumeBallotAttempt(context.userId, electionId, req.ip ?? "unknown"))) {
        res.status(429).json({ error: "Too many ballot submission attempts. Try again later." });
        return;
      }

      const receipt = randomBytes(32).toString("base64url");
      const receiptHash = sha256(receipt);
      const now = new Date();

      await prisma.$transaction(async (transaction) => {
        const election = await transaction.election.findFirst({
          where: { id: electionId, organizationId: context.activeOrganizationId },
          select: { id: true, status: true, startsAt: true, endsAt: true },
        });
        if (!election) throw new Error("ELECTION_NOT_FOUND");
        if (!election.startsAt || !election.endsAt || election.startsAt > now || election.endsAt <= now) {
          throw new Error("ELECTION_CLOSED");
        }
        if (election.status === "SCHEDULED") {
          await transaction.election.updateMany({
            where: { id: election.id, status: "SCHEDULED", startsAt: { lte: now }, endsAt: { gt: now } },
            data: { status: "ACTIVE" },
          });
        }
        const activeElection = await transaction.election.findFirst({
          where: { id: election.id, status: "ACTIVE" },
          select: { id: true },
        });
        if (!activeElection) throw new Error("ELECTION_NOT_ACTIVE");

        const membership = await transaction.membership.findFirst({
          where: {
            userId: context.userId,
            organizationId: context.activeOrganizationId,
            status: "ACTIVE",
            role: { in: ["VOTER", "CANDIDATE"] },
          },
          select: { id: true },
        });
        if (!membership) throw new Error("MEMBERSHIP_REQUIRED");

        const eligibility = await transaction.voterEligibility.findUnique({
          where: { electionId_userId: { electionId, userId: context.userId } },
          select: { status: true },
        });
        if (eligibility?.status !== "ELIGIBLE") throw new Error("NOT_ELIGIBLE");

        const positions = await transaction.position.findMany({
          where: { electionId },
          select: { id: true },
        });
        if (positions.length === 0 || positions.length !== selections.length) throw new Error("INVALID_BALLOT");
        const positionIds = new Set(positions.map((position) => position.id));
        if (selections.some((selection) => !positionIds.has(selection.positionId))) throw new Error("INVALID_BALLOT");

        const approvedCandidates = await transaction.candidate.findMany({
          where: {
            id: { in: selections.map((selection) => selection.candidateId) },
            status: "APPROVED",
            positionId: { in: selections.map((selection) => selection.positionId) },
            position: { is: { electionId } },
          },
          select: { id: true, positionId: true },
        });
        const candidateByPosition = new Map(approvedCandidates.map((candidate) => [candidate.positionId, candidate.id]));
        if (
          approvedCandidates.length !== selections.length ||
          selections.some((selection) => candidateByPosition.get(selection.positionId) !== selection.candidateId)
        ) {
          throw new Error("INVALID_CANDIDATE_SELECTION");
        }

        await transaction.voterParticipation.create({
          data: { electionId, userId: context.userId, receiptHash },
        });
        await transaction.ballot.create({
          data: {
            electionId,
            encryptedPayload: encrypted.encryptedPayload,
            integrityDigest: encrypted.integrityDigest,
          },
        });
      });

      res.status(201).json({
        receipt,
        message: "Your encrypted ballot was accepted. Keep this receipt to confirm submission; it cannot reveal your selections.",
      });
    } catch (error) {
      if (uniqueConstraint(error)) {
        res.status(409).json({ error: "A ballot has already been submitted for this election." });
        return;
      }
      const code = error instanceof Error ? error.message : "";
      const responses: Record<string, [number, string]> = {
        ELECTION_NOT_FOUND: [404, "Election not found in the active organization."],
        ELECTION_CLOSED: [409, "This election is outside its voting window."],
        ELECTION_NOT_ACTIVE: [409, "This election is not currently accepting ballots."],
        MEMBERSHIP_REQUIRED: [403, "An active voter or candidate membership is required."],
        NOT_ELIGIBLE: [403, "You are not eligible to vote in this election."],
        INVALID_BALLOT: [400, "Choose exactly one candidate for every position in this election."],
        INVALID_CANDIDATE_SELECTION: [400, "One or more selected candidates are not approved for the selected positions."],
      };
      const response = responses[code];
      if (response) {
        res.status(response[0]).json({ error: response[1] });
        return;
      }
      res.status(503).json({ error: "Your ballot could not be submitted. Please retry." });
    }
  },
);


router.get(
  "/tenant/elections/:electionId/results",
  requireSession,
  requireTenantRole("OWNER", "ADMIN", "ELECTION_OFFICER", "AUDITOR"),
  async (req: AuthenticatedRequest, res: Response) => {
    const context = auth(req);
    const electionId = routeParam(req, "electionId");
    try {
      await synchronizeElectionStatus(electionId, context.activeOrganizationId);
      const election = await prisma.election.findFirst({
        where: { id: electionId, organizationId: context.activeOrganizationId },
        select: { id: true, title: true, status: true, endsAt: true },
      });
      if (!election) {
        res.status(404).json({ error: "Election not found in the active organization." });
        return;
      }
      if (election.status !== "COMPLETED") {
        res.status(409).json({ error: "Verified results are available only after the election has completed." });
        return;
      }

      const [ballots, participationCount, positions] = await Promise.all([
        prisma.ballot.findMany({
          where: { electionId },
          select: { encryptedPayload: true, integrityDigest: true },
        }),
        prisma.voterParticipation.count({ where: { electionId } }),
        prisma.position.findMany({
          where: { electionId },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            candidates: {
              where: { status: "APPROVED" },
              orderBy: { createdAt: "asc" },
              select: { id: true, user: { select: { fullName: true } } },
            },
          },
        }),
      ]);

      const failIntegrity = async (reason: string) => {
        await prisma.auditLog.create({
          data: {
            organizationId: context.activeOrganizationId,
            userId: context.userId,
            action: "ELECTION_BALLOT_INTEGRITY_FAILURE",
            targetType: "Election",
            targetId: electionId,
            metadata: { reason, ballotCount: ballots.length, participationCount },
          },
        });
        res.status(503).json({ error: "Results are unavailable because ballot integrity could not be verified. Contact the election administrator." });
      };

      if (ballots.length !== participationCount || positions.length === 0) {
        await failIntegrity("BALLOT_PARTICIPATION_COUNT_MISMATCH");
        return;
      }

      const candidatePosition = new Map<string, string>();
      const candidateNames = new Map<string, string>();
      const voteCounts = new Map<string, Map<string, number>>();
      for (const position of positions) {
        const positionCounts = new Map<string, number>();
        for (const candidate of position.candidates) {
          candidatePosition.set(candidate.id, position.id);
          candidateNames.set(candidate.id, candidate.user.fullName);
          positionCounts.set(candidate.id, 0);
        }
        voteCounts.set(position.id, positionCounts);
      }

      for (const ballot of ballots) {
        const decoded = decryptBallot(electionId, ballot.encryptedPayload, ballot.integrityDigest);
        if (
          !decoded ||
          typeof decoded !== "object" ||
          !("version" in decoded) ||
          decoded.version !== 1 ||
          !("selections" in decoded) ||
          !Array.isArray(decoded.selections) ||
          decoded.selections.length !== positions.length
        ) {
          await failIntegrity("INVALID_OR_TAMPERED_BALLOT");
          return;
        }

        const seenPositions = new Set<string>();
        for (const rawSelection of decoded.selections) {
          if (
            typeof rawSelection !== "object" ||
            rawSelection === null ||
            !("positionId" in rawSelection) ||
            !("candidateId" in rawSelection) ||
            typeof rawSelection.positionId !== "string" ||
            typeof rawSelection.candidateId !== "string" ||
            seenPositions.has(rawSelection.positionId) ||
            candidatePosition.get(rawSelection.candidateId) !== rawSelection.positionId
          ) {
            await failIntegrity("INVALID_BALLOT_SELECTION");
            return;
          }
          seenPositions.add(rawSelection.positionId);
          const positionCounts = voteCounts.get(rawSelection.positionId);
          if (!positionCounts || !positionCounts.has(rawSelection.candidateId)) {
            await failIntegrity("UNKNOWN_BALLOT_SELECTION");
            return;
          }
          positionCounts.set(rawSelection.candidateId, positionCounts.get(rawSelection.candidateId)! + 1);
        }
        if (seenPositions.size !== positions.length) {
          await failIntegrity("INCOMPLETE_BALLOT");
          return;
        }
      }

      const results = positions.map((position) => {
        const counts = voteCounts.get(position.id)!;
        return {
          positionId: position.id,
          positionName: position.name,
          totalVotes: ballots.length,
          candidates: position.candidates
            .map((candidate) => ({
              candidateId: candidate.id,
              candidateName: candidateNames.get(candidate.id)!,
              votes: counts.get(candidate.id) ?? 0,
              percentage: ballots.length === 0
                ? 0
                : Number((((counts.get(candidate.id) ?? 0) / ballots.length) * 100).toFixed(2)),
            }))
            .sort((left, right) => right.votes - left.votes || left.candidateName.localeCompare(right.candidateName)),
        };
      });

      await prisma.auditLog.create({
        data: {
          organizationId: context.activeOrganizationId,
          userId: context.userId,
          action: "ELECTION_RESULTS_VIEWED",
          targetType: "Election",
          targetId: electionId,
          metadata: { totalBallots: ballots.length, positionCount: positions.length },
        },
      });

      res.json({
        election: { id: election.id, title: election.title, status: election.status, endsAt: election.endsAt },
        totalBallots: ballots.length,
        results,
        integrityVerified: true,
      });
    } catch {
      res.status(503).json({ error: "Election results are temporarily unavailable." });
    }
  },
);

export { router as ballotRouter };
