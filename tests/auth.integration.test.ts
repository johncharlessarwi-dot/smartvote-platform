import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import test from "node:test";
import { authRouter } from "../src/server/auth";
import { electionRouter } from "../src/server/elections";
import { voterCandidateRouter } from "../src/server/voters-candidates";
import { prisma } from "../src/server/db";
import { hashPassword } from "../src/server/password";

test("database-backed login is tenant-scoped, rejects cross-tenant access and revokes sessions", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 16);
  const slug = `test-${suffix}`;
  const outsiderSlug = `other-${suffix}`;
  const email = `owner-${suffix}@example.test`;
  const password = "Integration-test-password-2026!";
  let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;
  let organizationId = "";
  let outsiderOrganizationId = "";
  let userId = "";
  let voterUserId = "";
  let outsiderElectionId = "";
  const previousAppOrigin = process.env.APP_ORIGIN;

  try {
    const organization = await prisma.organization.create({
      data: {
        name: `Test Organization ${suffix}`,
        slug,
        type: "OTHER",
        contactEmail: email,
      },
    });
    organizationId = organization.id;

    const outsiderOrganization = await prisma.organization.create({
      data: {
        name: `Other Organization ${suffix}`,
        slug: outsiderSlug,
        type: "OTHER",
        contactEmail: email,
      },
    });
    outsiderOrganizationId = outsiderOrganization.id;

    const user = await prisma.user.create({
      data: {
        fullName: "Integration Test Owner",
        email,
        passwordHash: await hashPassword(password),
        emailVerifiedAt: new Date(),
      },
    });
    userId = user.id;

    await prisma.membership.create({
      data: {
        userId,
        organizationId,
        role: "OWNER",
        status: "ACTIVE",
      },
    });

    const outsiderElection = await prisma.election.create({
      data: {
        organizationId: outsiderOrganizationId,
        title: "Private election in another tenant",
        status: "DRAFT",
        createdById: userId,
      },
    });
    outsiderElectionId = outsiderElection.id;

    const voterEmail = `voter-${suffix}@example.test`;
    const voterPassword = "Integration-voter-password-2026!";
    const voterUser = await prisma.user.create({
      data: {
        fullName: "Integration Test Voter",
        email: voterEmail,
        passwordHash: await hashPassword(voterPassword),
        emailVerifiedAt: new Date(),
      },
    });
    voterUserId = voterUser.id;
    await prisma.membership.create({
      data: { userId: voterUserId, organizationId, role: "VOTER", status: "ACTIVE" },
    });

    const app = express();
    app.use(express.json());
    app.use("/api", authRouter);
    app.use("/api", electionRouter);
    app.use("/api", voterCandidateRouter);
    server = app.listen(0);
    await new Promise<void>((resolve, reject) => {
      server!.once("listening", resolve);
      server!.once("error", reject);
    });
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    process.env.APP_ORIGIN = origin;
    const baseUrl = origin;

    const missingOrigin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, organizationSlug: slug }),
    });
    assert.equal(missingOrigin.status, 403);

    const failedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password: "Wrong-password-2026!", organizationSlug: slug }),
    });
    assert.equal(failedLogin.status, 401);

    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password, organizationSlug: slug }),
    });
    assert.equal(login.status, 200);
    const loginBody = await login.json() as {
      user: { email: string };
      organization: { id: string; slug: string };
      role: string;
    };
    assert.equal(loginBody.user.email, email);
    assert.equal(loginBody.organization.id, organizationId);
    assert.equal(loginBody.role, "OWNER");

    const setCookie = login.headers.get("set-cookie");
    assert.ok(setCookie);
    const cookie = setCookie.split(";")[0];

    const me = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(me.status, 200);
    const meBody = await me.json() as { memberships: Array<{ organization: { slug: string } }> };
    assert.deepEqual(meBody.memberships.map((membership) => membership.organization.slug), [slug]);

    const impossibleDateElection = await fetch(`${baseUrl}/api/tenant/elections`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({
        title: "Impossible date",
        startsAt: "2027-02-31T10:00:00.000Z",
        endsAt: "2027-03-02T10:00:00.000Z",
      }),
    });
    assert.equal(impossibleDateElection.status, 400);

    const invalidElection = await fetch(`${baseUrl}/api/tenant/elections`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({
        title: "Invalid date range",
        startsAt: "2027-03-02T10:00:00.000Z",
        endsAt: "2027-03-01T10:00:00.000Z",
      }),
    });
    assert.equal(invalidElection.status, 400);

    const createdElectionResponse = await fetch(`${baseUrl}/api/tenant/elections`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({
        title: "Student Council Election",
        description: "Annual student leadership election.",
        startsAt: "2027-03-01T08:00:00.000Z",
        endsAt: "2027-03-02T17:00:00.000Z",
      }),
    });
    assert.equal(createdElectionResponse.status, 201);
    const createdElectionBody = await createdElectionResponse.json() as {
      election: { id: string; title: string; status: string };
    };
    assert.equal(createdElectionBody.election.status, "DRAFT");
    const electionId = createdElectionBody.election.id;

    const electionListResponse = await fetch(`${baseUrl}/api/tenant/elections`, {
      headers: { Cookie: cookie },
    });
    assert.equal(electionListResponse.status, 200);
    const electionListBody = await electionListResponse.json() as {
      elections: Array<{ id: string }>;
    };
    assert.deepEqual(electionListBody.elections.map((election) => election.id), [electionId]);

    const crossTenantElection = await fetch(`${baseUrl}/api/tenant/elections/${outsiderElectionId}`, {
      headers: { Cookie: cookie },
    });
    assert.equal(crossTenantElection.status, 404);

    const updateElection = await fetch(`${baseUrl}/api/tenant/elections/${electionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({ title: "Student Council Election 2027" }),
    });
    assert.equal(updateElection.status, 200);

    const createPosition = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/positions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({ name: "President", description: "Student union president." }),
    });
    assert.equal(createPosition.status, 201);
    const createdPositionBody = await createPosition.json() as { position: { id: string } };
    const positionId = createdPositionBody.position.id;

    const duplicatePosition = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/positions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({ name: "President" }),
    });
    assert.equal(duplicatePosition.status, 409);

    const positionsResponse = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/positions`, {
      headers: { Cookie: cookie },
    });
    assert.equal(positionsResponse.status, 200);
    const positionsBody = await positionsResponse.json() as { positions: Array<{ name: string }> };
    assert.deepEqual(positionsBody.positions.map((position) => position.name), ["President"]);

    const voterLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({
        email: `voter-${suffix}@example.test`,
        password: "Integration-voter-password-2026!",
        organizationSlug: slug,
      }),
    });
    assert.equal(voterLogin.status, 200);
    const voterSetCookie = voterLogin.headers.get("set-cookie");
    assert.ok(voterSetCookie);
    const voterCookie = voterSetCookie.split(";")[0];

    const voterImport = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/voters/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({ emails: [`voter-${suffix}@example.test`, `missing-${suffix}@example.test`] }),
    });
    assert.equal(voterImport.status, 200);
    const voterImportBody = await voterImport.json() as { importedCount: number; unmatchedEmails: string[] };
    assert.equal(voterImportBody.importedCount, 1);
    assert.deepEqual(voterImportBody.unmatchedEmails, [`missing-${suffix}@example.test`]);

    const voterList = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/voters`, {
      headers: { Cookie: cookie },
    });
    assert.equal(voterList.status, 200);
    const voterListBody = await voterList.json() as { voters: Array<{ user: { email: string }; status: string }> };
    assert.equal(voterListBody.voters.length, 1);
    assert.equal(voterListBody.voters[0].status, "ELIGIBLE");

    const updateVoterStatus = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/voters/${voterUserId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({ status: "SUSPENDED" }),
    });
    assert.equal(updateVoterStatus.status, 200);

    const candidateApplication = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/positions/${positionId}/candidates`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: voterCookie, Origin: origin },
      body: JSON.stringify({ manifesto: "Improve student representation and transparent services." }),
    });
    assert.equal(candidateApplication.status, 201);
    const candidateApplicationBody = await candidateApplication.json() as { candidate: { id: string; status: string } };
    assert.equal(candidateApplicationBody.candidate.status, "PENDING");
    const candidateId = candidateApplicationBody.candidate.id;

    const duplicateApplication = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/positions/${positionId}/candidates`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: voterCookie, Origin: origin },
      body: JSON.stringify({ manifesto: "Duplicate application." }),
    });
    assert.equal(duplicateApplication.status, 409);

    const candidateList = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/candidates`, {
      headers: { Cookie: cookie },
    });
    assert.equal(candidateList.status, 200);
    const candidateListBody = await candidateList.json() as { candidates: Array<{ id: string; status: string }> };
    assert.equal(candidateListBody.candidates.length, 1);
    assert.equal(candidateListBody.candidates[0].status, "PENDING");

    const approveCandidate = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/candidates/${candidateId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({ status: "APPROVED" }),
    });
    assert.equal(approveCandidate.status, 200);

    const voterCannotReadVoterRegister = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/voters`, {
      headers: { Cookie: voterCookie },
    });
    assert.equal(voterCannotReadVoterRegister.status, 403);

    const voterCannotReviewCandidates = await fetch(`${baseUrl}/api/tenant/elections/${electionId}/candidates`, {
      headers: { Cookie: voterCookie },
    });
    assert.equal(voterCannotReviewCandidates.status, 403);

    const voterCreateElection = await fetch(`${baseUrl}/api/tenant/elections`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: voterCookie, Origin: origin },
      body: JSON.stringify({ title: "Voter must not create this" }),
    });
    assert.equal(voterCreateElection.status, 403);

    const voterLogout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: voterCookie, Origin: origin },
    });
    assert.equal(voterLogout.status, 204);

    const allowedTenant = await fetch(`${baseUrl}/api/tenant/context`, {
      method: "POST",
      headers: { Cookie: cookie, Origin: origin, "x-organization-slug": slug },
    });
    assert.equal(allowedTenant.status, 200);

    const forbiddenTenant = await fetch(`${baseUrl}/api/tenant/context`, {
      method: "POST",
      headers: { Cookie: cookie, Origin: origin, "x-organization-slug": outsiderSlug },
    });
    assert.equal(forbiddenTenant.status, 403);

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: cookie, Origin: origin },
    });
    assert.equal(logout.status, 204);

    const afterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(afterLogout.status, 401);
  } finally {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => {
        server!.close((error) => error ? reject(error) : resolve());
      });
    }
    if (organizationId || outsiderOrganizationId) {
      await prisma.organization.deleteMany({
        where: { id: { in: [organizationId, outsiderOrganizationId].filter(Boolean) } },
      });
    }
    if (userId || voterUserId) {
      await prisma.user.deleteMany({ where: { id: { in: [userId, voterUserId].filter(Boolean) } } });
    }
    await prisma.$disconnect();
    if (previousAppOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = previousAppOrigin;
  }
});
