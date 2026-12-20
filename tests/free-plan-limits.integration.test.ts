import "dotenv/config";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import express from "express";
import test from "node:test";
import { prisma } from "../src/server/db";

test("FREE plan limits are enforced through the tenant APIs at and beyond every cap", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const previous = {
    nodeEnv: process.env.NODE_ENV,
    appOrigin: process.env.APP_ORIGIN,
    resendKey: process.env.RESEND_API_KEY,
    emailFrom: process.env.EMAIL_FROM,
    appUrl: process.env.APP_URL,
  };
  process.env.NODE_ENV = "development";
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  delete process.env.APP_URL;

  const { authRouter } = await import("../src/server/auth");
  const { electionRouter } = await import("../src/server/elections");
  const { voterCandidateRouter } = await import("../src/server/voters-candidates");
  const { invitationRouter } = await import("../src/server/invitations");
  const suffix = randomUUID().replaceAll("-", "");
  const email = (name: string) => `${name}-${suffix}@example.test`;
  const createdUserIds: string[] = [];
  let organizationId = "";
  let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;

  const createUser = async (name: string, role: "OWNER" | "VOTER" | "CANDIDATE" = "VOTER") => {
    const user = await prisma.user.create({
      data: { fullName: name, email: email(name.toLowerCase().replace(/[^a-z0-9]/g, "")), passwordHash: "integration-test-password-hash", emailVerifiedAt: new Date() },
    });
    createdUserIds.push(user.id);
    await prisma.membership.create({ data: { userId: user.id, organizationId, role, status: "ACTIVE" } });
    return user;
  };
  const createSession = async (userId: string) => {
    const token = randomBytes(32).toString("base64url");
    await prisma.session.create({ data: { userId, activeOrganizationId: organizationId, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 60 * 60 * 1000) } });
    return token;
  };

  try {
    const owner = await prisma.user.create({
      data: { fullName: "Quota Test Owner", email: email("owner"), passwordHash: "integration-test-password-hash", emailVerifiedAt: new Date() },
    });
    createdUserIds.push(owner.id);
    const organization = await prisma.organization.create({
      data: { name: "FREE quota integration", slug: `free-quota-${suffix.slice(0, 18)}`, type: "OTHER", contactEmail: owner.email },
    });
    organizationId = organization.id;
    await prisma.membership.create({ data: { userId: owner.id, organizationId, role: "OWNER", status: "ACTIVE" } });
    await prisma.subscription.create({ data: { organizationId, plan: "FREE", status: "ACTIVE" } });
    const ownerToken = await createSession(owner.id);

    const app = express();
    app.use(express.json());
    app.use("/api", authRouter);
    app.use("/api", electionRouter);
    app.use("/api", voterCandidateRouter);
    app.use("/api", invitationRouter);
    server = app.listen(0);
    await new Promise<void>((resolve, reject) => {
      server!.once("listening", resolve);
      server!.once("error", reject);
    });
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    process.env.APP_ORIGIN = origin;

    const post = (path: string, body: unknown, token = ownerToken) => fetch(`${origin}/api${path}`, {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Cookie: `smartvote_session=${token}; __Host-smartvote_session=${token}`,
      },
      body: JSON.stringify(body),
    });
    const assertLimit = async (response: Response, limitName: string, currentUsage: number, maxAllowed: number) => {
      assert.equal(response.status, 403);
      const body = await response.json() as Record<string, unknown>;
      assert.equal(body.code, "PLAN_LIMIT_EXCEEDED");
      assert.equal(body.limitName, limitName);
      assert.equal(body.currentUsage, currentUsage);
      assert.equal(body.maxAllowed, maxAllowed);
    };

    // 2 elections per UTC calendar month: the second succeeds, the third is blocked.
    assert.equal((await post("/tenant/elections", { title: "Monthly election one" })).status, 201);
    assert.equal((await post("/tenant/elections", { title: "Monthly election two" })).status, 201);
    await assertLimit(await post("/tenant/elections", { title: "Monthly election three" }), "electionsPerCalendarMonth", 2, 2);

    // 5 positions per election: the fifth succeeds and the sixth is blocked.
    const positionElection = await prisma.election.create({ data: { organizationId, title: "Position cap test", createdById: owner.id } });
    await prisma.position.createMany({ data: Array.from({ length: 4 }, (_, i) => ({ electionId: positionElection.id, name: `Position ${i + 1}` })) });
    assert.equal((await post(`/tenant/elections/${positionElection.id}/positions`, { name: "Position 5" })).status, 201);
    await assertLimit(await post(`/tenant/elections/${positionElection.id}/positions`, { name: "Position 6" }), "positionsPerElection", 5, 5);

    // 200 voters per election: voter 200 succeeds; voter 201 is blocked.
    const voterElection = await prisma.election.create({ data: { organizationId, title: "Voter cap test", createdById: owner.id } });
    const voterUsers = await Promise.all(Array.from({ length: 201 }, (_, i) => prisma.user.create({
      data: { fullName: `Voter ${i}`, email: email(`voter${i}`), passwordHash: "integration-test-password-hash" },
    })));
    createdUserIds.push(...voterUsers.map(user => user.id));
    await prisma.membership.createMany({ data: voterUsers.map(user => ({ userId: user.id, organizationId, role: "VOTER" as const, status: "ACTIVE" as const })) });
    await prisma.voterEligibility.createMany({ data: voterUsers.slice(0, 199).map(user => ({ electionId: voterElection.id, userId: user.id, status: "ELIGIBLE" as const })) });
    assert.equal((await post(`/tenant/elections/${voterElection.id}/voters/import`, { emails: [voterUsers[199].email] })).status, 200);
    await assertLimit(await post(`/tenant/elections/${voterElection.id}/voters/import`, { emails: [voterUsers[200].email] }), "votersPerElection", 200, 200);

    // 20 candidates per election: candidate 20 succeeds; candidate 21 is blocked.
    const candidateElection = await prisma.election.create({ data: { organizationId, title: "Candidate cap test", createdById: owner.id } });
    const candidatePosition = await prisma.position.create({ data: { electionId: candidateElection.id, name: "Candidate seat" } });
    const candidateUsers = await Promise.all(Array.from({ length: 21 }, (_, i) => prisma.user.create({
      data: { fullName: `Candidate ${i}`, email: email(`candidate${i}`), passwordHash: "integration-test-password-hash" },
    })));
    createdUserIds.push(...candidateUsers.map(user => user.id));
    await prisma.membership.createMany({ data: candidateUsers.map(user => ({ userId: user.id, organizationId, role: "CANDIDATE" as const, status: "ACTIVE" as const })) });
    await prisma.candidate.createMany({ data: candidateUsers.slice(2).map(user => ({ positionId: candidatePosition.id, userId: user.id })) });
    const candidateToken1 = await createSession(candidateUsers[0].id);
    const candidateToken2 = await createSession(candidateUsers[1].id);
    assert.equal((await post(`/tenant/elections/${candidateElection.id}/positions/${candidatePosition.id}/candidates`, {}, candidateToken1)).status, 201);
    await assertLimit(await post(`/tenant/elections/${candidateElection.id}/positions/${candidatePosition.id}/candidates`, {}, candidateToken2), "candidatesPerElection", 20, 20);

    // 3 admin/manager seats, including the OWNER and pending admin invitations.
    assert.equal((await post("/tenant/invitations", { email: email("adminone"), role: "ADMIN" })).status, 201);
    assert.equal((await post("/tenant/invitations", { email: email("admintwo"), role: "ADMIN" })).status, 201);
    await assertLimit(await post("/tenant/invitations", { email: email("adminthree"), role: "ADMIN" }), "adminAccountsPerOrganization", 3, 3);

    // One overlapping ACTIVE election: first launch succeeds, overlapping launch is blocked.
    const startsAt = new Date(Date.now() - 60_000);
    const endsAt = new Date(Date.now() + 60 * 60 * 1000);
    const activeElectionIds: string[] = [];
    for (const title of ["Active election one", "Active election two"]) {
      const election = await prisma.election.create({ data: { organizationId, title, createdById: owner.id, startsAt, endsAt } });
      activeElectionIds.push(election.id);
      const position = await prisma.position.create({ data: { electionId: election.id, name: "President" } });
      await prisma.candidate.create({ data: { positionId: position.id, userId: candidateUsers[0].id, status: "APPROVED" } });
      await prisma.voterEligibility.create({ data: { electionId: election.id, userId: voterUsers[0].id, status: "ELIGIBLE" } });
    }
    assert.equal((await post(`/tenant/elections/${activeElectionIds[0]}/launch`, {})).status, 200);
    await assertLimit(await post(`/tenant/elections/${activeElectionIds[1]}/launch`, {}), "activeElections", 1, 1);

    const blockedEvents = await prisma.auditLog.count({ where: { organizationId, action: "PLAN_LIMIT_EXCEEDED" } });
    assert.equal(blockedEvents, 6);
  } finally {
    if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
    if (organizationId) await prisma.organization.deleteMany({ where: { id: organizationId } });
    if (createdUserIds.length) await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous.nodeEnv;
    if (previous.appOrigin === undefined) delete process.env.APP_ORIGIN; else process.env.APP_ORIGIN = previous.appOrigin;
    if (previous.resendKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = previous.resendKey;
    if (previous.emailFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = previous.emailFrom;
    if (previous.appUrl === undefined) delete process.env.APP_URL; else process.env.APP_URL = previous.appUrl;
  }
});
