import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import test from "node:test";
import { authRouter } from "../src/server/auth";
import { onboardingRouter } from "../src/server/onboarding";
import { prisma } from "../src/server/db";

test("organization self-service signup verifies owner email before login", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 14);
  const slug = `signup-${suffix}`;
  const email = `owner-${suffix}@example.test`;
  const password = "Organization-owner-password-2026!";
  const previous = {
    appOrigin: process.env.APP_ORIGIN,
    appUrl: process.env.APP_URL,
    resendKey: process.env.RESEND_API_KEY,
    emailFrom: process.env.EMAIL_FROM,
  };
  const originalFetch = globalThis.fetch;
  const mailCapture: { payload?: Record<string, unknown> } = {};
  let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;
  let organizationId = "";
  let userId = "";

  try {
    process.env.APP_URL = "https://smartvote.example.test";
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "SmartVote <no-reply@example.test>";

    globalThis.fetch = (async (input, init) => {
      const url = typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
      if (url === "https://api.resend.com/emails") {
        mailCapture.payload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return new Response(JSON.stringify({ id: "email_test_id" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const app = express();
    app.use(express.json());
    app.use("/api", authRouter);
    app.use("/api", onboardingRouter);
    server = app.listen(0);
    await new Promise<void>((resolve, reject) => {
      server!.once("listening", resolve);
      server!.once("error", reject);
    });
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    process.env.APP_ORIGIN = origin;

    const registration = await fetch(`${origin}/api/organizations/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({
        organizationName: `Test University ${suffix}`,
        organizationSlug: slug,
        organizationType: "UNIVERSITY",
        fullName: "Integration Owner",
        email,
        password,
      }),
    });
    assert.equal(registration.status, 202);
    const registrationBody = await registration.json() as { organization: { id: string; slug: string } };
    organizationId = registrationBody.organization.id;
    assert.equal(registrationBody.organization.slug, slug);
    const pendingOrganization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { status: true } });
    assert.equal(pendingOrganization?.status, "PENDING_VERIFICATION");
    const capturedMail = mailCapture.payload as Record<string, unknown> | undefined;
    assert.ok(capturedMail);
    assert.deepEqual(capturedMail.to, [email]);

    const html = String(capturedMail.html);
    const link = html.match(/href="([^"]+)"/)?.[1];
    assert.ok(link, "verification email must contain a link");
    const token = new URL(link).searchParams.get("verifyEmail");
    assert.ok(token);
    assert.equal(JSON.stringify(registrationBody).includes(token), false);

    const beforeVerification = await fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password, organizationSlug: slug }),
    });
    assert.equal(beforeVerification.status, 401);

    const verified = await fetch(`${origin}/api/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ token }),
    });
    assert.equal(verified.status, 200);
    assert.equal((await verified.json() as { verified: boolean }).verified, true);

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, emailVerifiedAt: true } });
    assert.ok(user);
    assert.ok(user.emailVerifiedAt);
    userId = user.id;
    const activeOrganization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { status: true } });
    assert.equal(activeOrganization?.status, "ACTIVE");

    const ownerMembership = await prisma.membership.findFirst({
      where: { userId, organizationId, role: "OWNER", status: "ACTIVE" },
    });
    assert.ok(ownerMembership);
    const subscription = await prisma.subscription.findUnique({ where: { organizationId } });
    assert.equal(subscription?.plan, "FREE");
    assert.equal(subscription?.status, "TRIALING");

    const replay = await fetch(`${origin}/api/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ token }),
    });
    assert.equal(replay.status, 404);

    const login = await fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password, organizationSlug: slug }),
    });
    assert.equal(login.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
    if (previous.appOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = previous.appOrigin;
    if (previous.appUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous.appUrl;
    if (previous.resendKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous.resendKey;
    if (previous.emailFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = previous.emailFrom;

    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    if (organizationId) await prisma.organization.deleteMany({ where: { id: organizationId } });
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
  }
});
