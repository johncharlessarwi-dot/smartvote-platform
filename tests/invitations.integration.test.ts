import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import test from "node:test";
import { authRouter } from "../src/server/auth";
import { invitationRouter } from "../src/server/invitations";
import { prisma } from "../src/server/db";
import { hashPassword } from "../src/server/password";

test("organization invitations support development fallback and fail closed in production without email", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 14);
  const slug = `invite-${suffix}`;
  const ownerEmail = `owner-${suffix}@example.test`;
  const inviteeEmail = `member-${suffix}@example.test`;
  const productionEmail = `prod-${suffix}@example.test`;
  const ownerPassword = "Invitation-owner-password-2026!";
  const inviteePassword = "Invitation-member-password-2026!";
  const previous = {
    nodeEnv: process.env.NODE_ENV,
    appOrigin: process.env.APP_ORIGIN,
    appUrl: process.env.APP_URL,
    resendApiKey: process.env.RESEND_API_KEY,
    emailFrom: process.env.EMAIL_FROM,
    requireAdminMfa: process.env.REQUIRE_ADMIN_MFA,
  };
  let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;
  let organizationId = "";
  const userIds: string[] = [];

  try {
    process.env.NODE_ENV = "development";
    process.env.APP_URL = "";
    process.env.RESEND_API_KEY = "";
    process.env.EMAIL_FROM = "";
    process.env.REQUIRE_ADMIN_MFA = "false";

    const organization = await prisma.organization.create({
      data: {
        name: `Invitation Organization ${suffix}`,
        slug,
        type: "OTHER",
        status: "ACTIVE",
        contactEmail: ownerEmail,
      },
    });
    organizationId = organization.id;
    const owner = await prisma.user.create({
      data: {
        fullName: "Invitation Owner",
        email: ownerEmail,
        passwordHash: await hashPassword(ownerPassword),
        emailVerifiedAt: new Date(),
      },
    });
    userIds.push(owner.id);
    await prisma.membership.create({
      data: { userId: owner.id, organizationId, role: "OWNER", status: "ACTIVE" },
    });

    const app = express();
    app.use(express.json());
    app.use("/api", authRouter);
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

    const login = await fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: ownerEmail, password: ownerPassword, organizationSlug: slug }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);

    const manualInvitation = await fetch(`${origin}/api/tenant/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({ email: inviteeEmail, role: "VOTER" }),
    });
    assert.equal(manualInvitation.status, 201);
    const manualBody = await manualInvitation.json() as {
      token: string;
      delivery: string;
      invitation: { status?: string };
    };
    assert.equal(manualBody.delivery, "MANUAL_SECURE_SHARE");
    assert.ok(manualBody.token.length >= 40);

    const accepted = await fetch(`${origin}/api/invitations/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({
        token: manualBody.token,
        fullName: "Invited Member",
        password: inviteePassword,
      }),
    });
    assert.equal(accepted.status, 200);
    const acceptedBody = await accepted.json() as { accepted: boolean; user: { id: string; email: string } };
    assert.equal(acceptedBody.accepted, true);
    assert.equal(acceptedBody.user.email, inviteeEmail);
    userIds.push(acceptedBody.user.id);

    process.env.NODE_ENV = "production";
    const blockedProductionInvite = await fetch(`${origin}/api/tenant/invitations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
      body: JSON.stringify({ email: productionEmail, role: "VOTER" }),
    });
    assert.equal(blockedProductionInvite.status, 503);
    assert.equal(
      await prisma.invitation.count({ where: { organizationId, email: productionEmail } }),
      0,
    );

    process.env.APP_URL = "https://smartvote.example";
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "SmartVote <no-reply@smartvote.example>";
    const originalFetch = globalThis.fetch;
    let resendStatus = 200;
    const resendRequests: Array<{ to: string[]; html: string }> = [];
    globalThis.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url === "https://api.resend.com/emails") {
        const body = JSON.parse(String(init?.body)) as { to: string[]; html: string };
        resendRequests.push(body);
        return new Response("{}", { status: resendStatus });
      }
      return originalFetch(input, init);
    };

    try {
      const emailedInvitation = await fetch(`${origin}/api/tenant/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
        body: JSON.stringify({ email: productionEmail, role: "AUDITOR" }),
      });
      assert.equal(emailedInvitation.status, 201);
      const emailedBody = await emailedInvitation.json() as { delivery: string; token?: string };
      assert.equal(emailedBody.delivery, "EMAIL_SENT");
      assert.equal("token" in emailedBody, false);
      assert.equal(resendRequests.length, 1);
      assert.deepEqual(resendRequests[0]?.to, [productionEmail]);
      const inviteLink = resendRequests[0]?.html.match(/href="([^"]+)"/)?.[1];
      assert.ok(inviteLink);
      assert.ok(new URL(inviteLink).searchParams.get("acceptInvitation"));

      resendStatus = 500;
      const failedDeliveryEmail = `failed-${suffix}@example.test`;
      const failedInvitation = await fetch(`${origin}/api/tenant/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie, Origin: origin },
        body: JSON.stringify({ email: failedDeliveryEmail, role: "VOTER" }),
      });
      assert.equal(failedInvitation.status, 503);
      const revokedInvitation = await prisma.invitation.findFirst({
        where: { organizationId, email: failedDeliveryEmail },
        select: { status: true, revokedAt: true },
      });
      assert.equal(revokedInvitation?.status, "REVOKED");
      assert.ok(revokedInvitation?.revokedAt);
    } finally {
      globalThis.fetch = originalFetch;
    }
  } finally {
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous.nodeEnv;
    if (previous.appOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = previous.appOrigin;
    if (previous.appUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous.appUrl;
    if (previous.resendApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous.resendApiKey;
    if (previous.emailFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = previous.emailFrom;
    if (previous.requireAdminMfa === undefined) delete process.env.REQUIRE_ADMIN_MFA;
    else process.env.REQUIRE_ADMIN_MFA = previous.requireAdminMfa;

    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    if (organizationId) await prisma.organization.deleteMany({ where: { id: organizationId } });
    if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
});
