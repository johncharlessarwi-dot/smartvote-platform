import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import test from "node:test";
import { authRouter } from "../src/server/auth";
import { electionRouter } from "../src/server/elections";
import { ballotRouter, decryptBallot } from "../src/server/ballots";
import { voterCandidateRouter } from "../src/server/voters-candidates";
import { prisma } from "../src/server/db";
import { hashPassword } from "../src/server/password";

test("launched elections accept one encrypted ballot from an eligible tenant voter", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 14);
  const slug = `ballot-${suffix}`;
  const ownerEmail = `owner-${suffix}@example.test`;
  const voterEmail = `voter-${suffix}@example.test`;
  const candidateEmail = `candidate-${suffix}@example.test`;
  const password = "Ballot-test-password-2026!";
  const previous = {
    appOrigin: process.env.APP_ORIGIN,
    encryptionKey: process.env.BALLOT_ENCRYPTION_KEY,
    integrityKey: process.env.BALLOT_INTEGRITY_KEY,
    requireAdminMfa: process.env.REQUIRE_ADMIN_MFA,
  };
  let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;
  let organizationId = "";
  const userIds: string[] = [];

  try {
    process.env.BALLOT_ENCRYPTION_KEY = Buffer.alloc(32, 11).toString("hex");
    process.env.BALLOT_INTEGRITY_KEY = Buffer.alloc(32, 12).toString("hex");
    process.env.REQUIRE_ADMIN_MFA = "false";

    const organization = await prisma.organization.create({
      data: {
        name: `Ballot Organization ${suffix}`,
        slug,
        type: "OTHER",
        status: "ACTIVE",
        contactEmail: ownerEmail,
      },
    });
    organizationId = organization.id;

    const passwordHash = await hashPassword(password);
    const [owner, voter, candidateUser] = await Promise.all([
      prisma.user.create({ data: { fullName: "Ballot Owner", email: ownerEmail, passwordHash, emailVerifiedAt: new Date() } }),
      prisma.user.create({ data: { fullName: "Eligible Voter", email: voterEmail, passwordHash, emailVerifiedAt: new Date() } }),
      prisma.user.create({ data: { fullName: "Approved Candidate", email: candidateEmail, passwordHash, emailVerifiedAt: new Date() } }),
    ]);
    userIds.push(owner.id, voter.id, candidateUser.id);

    await prisma.membership.createMany({
      data: [
        { userId: owner.id, organizationId, role: "OWNER", status: "ACTIVE" },
        { userId: voter.id, organizationId, role: "VOTER", status: "ACTIVE" },
        { userId: candidateUser.id, organizationId, role: "CANDIDATE", status: "ACTIVE" },
      ],
    });

    const election = await prisma.election.create({
      data: {
        organizationId,
        title: `Test Election ${suffix}`,
        status: "DRAFT",
        startsAt: new Date(Date.now() - 60_000),
        endsAt: new Date(Date.now() + 60 * 60_000),
        createdById: owner.id,
      },
    });
    const position = await prisma.position.create({
      data: { electionId: election.id, name: "President" },
    });
    const candidate = await prisma.candidate.create({
      data: { positionId: position.id, userId: candidateUser.id, status: "APPROVED" },
    });
    await prisma.voterEligibility.create({
      data: { electionId: election.id, userId: voter.id, status: "ELIGIBLE" },
    });

    const app = express();
    app.use(express.json());
    app.use("/api", authRouter);
    app.use("/api", electionRouter);
    app.use("/api", voterCandidateRouter);
    app.use("/api", ballotRouter);
    server = app.listen(0);
    await new Promise<void>((resolve, reject) => {
      server!.once("listening", resolve);
      server!.once("error", reject);
    });
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    process.env.APP_ORIGIN = origin;

    const login = async (email: string) => fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password, organizationSlug: slug }),
    });
    const ownerLogin = await login(ownerEmail);
    assert.equal(ownerLogin.status, 200);
    const ownerCookie = ownerLogin.headers.get("set-cookie")?.split(";")[0];
    assert.ok(ownerCookie);

    const candidateEligibilityImport = await fetch(`${origin}/api/tenant/elections/${election.id}/voters/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: ownerCookie, Origin: origin },
      body: JSON.stringify({ emails: [candidateEmail] }),
    });
    assert.equal(candidateEligibilityImport.status, 200);
    assert.equal((await candidateEligibilityImport.json() as { importedCount: number }).importedCount, 1);

    const launch = await fetch(`${origin}/api/tenant/elections/${election.id}/launch`, {
      method: "POST",
      headers: { Cookie: ownerCookie, Origin: origin },
    });
    assert.equal(launch.status, 200);
    assert.equal((await launch.json() as { election: { status: string } }).election.status, "ACTIVE");

    const voterLogin = await login(voterEmail);
    assert.equal(voterLogin.status, 200);
    const voterCookie = voterLogin.headers.get("set-cookie")?.split(";")[0];
    assert.ok(voterCookie);

    const ballotView = await fetch(`${origin}/api/tenant/elections/${election.id}/ballot`, {
      headers: { Cookie: voterCookie },
    });
    assert.equal(ballotView.status, 200);
    const ballotViewBody = await ballotView.json() as {
      canVote: boolean;
      positions: Array<{ id: string; candidates: Array<{ id: string; fullName: string }> }>;
    };
    assert.equal(ballotViewBody.canVote, true);
    assert.equal(ballotViewBody.positions[0]?.id, position.id);
    assert.deepEqual(ballotViewBody.positions[0]?.candidates, [{ id: candidate.id, fullName: "Approved Candidate" }]);

    const statusBefore = await fetch(`${origin}/api/tenant/elections/${election.id}/ballot-status`, {
      headers: { Cookie: voterCookie },
    });
    assert.equal(statusBefore.status, 200);
    assert.equal((await statusBefore.json() as { canVote: boolean }).canVote, true);

    const cast = await fetch(`${origin}/api/tenant/elections/${election.id}/ballots`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: voterCookie, Origin: origin },
      body: JSON.stringify({ selections: [{ positionId: position.id, candidateId: candidate.id }] }),
    });
    assert.equal(cast.status, 201);
    const castBody = await cast.json() as { receipt: string };
    assert.ok(castBody.receipt.length >= 40);

    const [participation, ballots] = await Promise.all([
      prisma.voterParticipation.findUnique({
        where: { electionId_userId: { electionId: election.id, userId: voter.id } },
      }),
      prisma.ballot.findMany({ where: { electionId: election.id } }),
    ]);
    assert.ok(participation);
    assert.notEqual(participation.receiptHash, castBody.receipt);
    assert.equal(ballots.length, 1);
    const decoded = decryptBallot(election.id, ballots[0]!.encryptedPayload, ballots[0]!.integrityDigest) as {
      version: number;
      selections: Array<{ positionId: string; candidateId: string }>;
    };
    assert.equal(decoded.version, 1);
    assert.deepEqual(decoded.selections, [{ positionId: position.id, candidateId: candidate.id }]);

    const duplicate = await fetch(`${origin}/api/tenant/elections/${election.id}/ballots`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: voterCookie, Origin: origin },
      body: JSON.stringify({ selections: [{ positionId: position.id, candidateId: candidate.id }] }),
    });
    assert.equal(duplicate.status, 409);

    const statusAfter = await fetch(`${origin}/api/tenant/elections/${election.id}/ballot-status`, {
      headers: { Cookie: voterCookie },
    });
    const statusBody = await statusAfter.json() as { hasVoted: boolean; canVote: boolean };
    assert.equal(statusBody.hasVoted, true);
    assert.equal(statusBody.canVote, false);

    const ballotAfterVote = await fetch(`${origin}/api/tenant/elections/${election.id}/ballot`, {
      headers: { Cookie: voterCookie },
    });
    assert.equal(ballotAfterVote.status, 200);
    const ballotAfterVoteBody = await ballotAfterVote.json() as { hasVoted: boolean; canVote: boolean };
    assert.equal(ballotAfterVoteBody.hasVoted, true);
    assert.equal(ballotAfterVoteBody.canVote, false);

    const earlyResults = await fetch(`${origin}/api/tenant/elections/${election.id}/results`, {
      headers: { Cookie: ownerCookie },
    });
    assert.equal(earlyResults.status, 409);

    await prisma.election.update({
      where: { id: election.id },
      data: { endsAt: new Date(Date.now() - 1_000) },
    });
    const resultsResponse = await fetch(`${origin}/api/tenant/elections/${election.id}/results`, {
      headers: { Cookie: ownerCookie },
    });
    assert.equal(resultsResponse.status, 200);
    const resultsBody = await resultsResponse.json() as {
      totalBallots: number;
      integrityVerified: boolean;
      results: Array<{ totalVotes: number; candidates: Array<{ candidateId: string; votes: number; percentage: number }> }>;
    };
    assert.equal(resultsBody.integrityVerified, true);
    assert.equal(resultsBody.totalBallots, 1);
    assert.equal(resultsBody.results[0]?.totalVotes, 1);
    assert.deepEqual(resultsBody.results[0]?.candidates[0], {
      candidateId: candidate.id,
      candidateName: "Approved Candidate",
      votes: 1,
      percentage: 100,
    });

    await prisma.ballot.updateMany({
      where: { electionId: election.id },
      data: { integrityDigest: "0".repeat(64) },
    });
    const tamperedResults = await fetch(`${origin}/api/tenant/elections/${election.id}/results`, {
      headers: { Cookie: ownerCookie },
    });
    assert.equal(tamperedResults.status, 503);
    const integrityEvent = await prisma.auditLog.findFirst({
      where: { organizationId, targetId: election.id, action: "ELECTION_BALLOT_INTEGRITY_FAILURE" },
    });
    assert.ok(integrityEvent);
  } finally {
    if (previous.appOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = previous.appOrigin;
    if (previous.encryptionKey === undefined) delete process.env.BALLOT_ENCRYPTION_KEY;
    else process.env.BALLOT_ENCRYPTION_KEY = previous.encryptionKey;
    if (previous.integrityKey === undefined) delete process.env.BALLOT_INTEGRITY_KEY;
    else process.env.BALLOT_INTEGRITY_KEY = previous.integrityKey;
    if (previous.requireAdminMfa === undefined) delete process.env.REQUIRE_ADMIN_MFA;
    else process.env.REQUIRE_ADMIN_MFA = previous.requireAdminMfa;

    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    if (organizationId) await prisma.organization.deleteMany({ where: { id: organizationId } });
    if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
});
