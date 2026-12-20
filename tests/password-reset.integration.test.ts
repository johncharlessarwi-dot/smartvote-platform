import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import test from "node:test";
import { authRouter } from "../src/server/auth";
import { accountRecoveryRouter } from "../src/server/account-recovery";
import { prisma } from "../src/server/db";
import { hashPassword } from "../src/server/password";

test("password reset is one-time, non-enumerating and revokes previous sessions", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 14);
  const slug = `reset-${suffix}`;
  const email = `owner-${suffix}@example.test`;
  const oldPassword = "Original-owner-password-2026!";
  const newPassword = "Replacement-owner-password-2026!";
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

    const organization = await prisma.organization.create({
      data: {
        name: `Password Reset Organization ${suffix}`,
        slug,
        type: "OTHER",
        status: "ACTIVE",
        contactEmail: email,
      },
    });
    organizationId = organization.id;

    const user = await prisma.user.create({
      data: {
        fullName: "Password Reset Owner",
        email,
        passwordHash: await hashPassword(oldPassword),
        emailVerifiedAt: new Date(),
      },
    });
    userId = user.id;
    await prisma.membership.create({
      data: { userId, organizationId, role: "OWNER", status: "ACTIVE" },
    });

    const app = express();
    app.use(express.json());
    app.use("/api", authRouter);
    app.use("/api", accountRecoveryRouter);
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
      body: JSON.stringify({ email, password: oldPassword, organizationSlug: slug }),
    });
    assert.equal(login.status, 200);
    const setCookie = login.headers.get("set-cookie");
    assert.ok(setCookie);
    const cookie = setCookie.split(";")[0];

    const activeSession = await fetch(`${origin}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(activeSession.status, 200);

    const unknownEmailRequest = await fetch(`${origin}/api/auth/password-reset/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: `unknown-${suffix}@example.test` }),
    });
    assert.equal(unknownEmailRequest.status, 202);
    const unknownMessage = (await unknownEmailRequest.json() as { message: string }).message;

    const resetRequest = await fetch(`${origin}/api/auth/password-reset/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email }),
    });
    assert.equal(resetRequest.status, 202);
    const resetResponseBody = await resetRequest.json() as { message: string };
    const resetMessage = resetResponseBody.message;
    assert.equal(resetMessage, unknownMessage);

    const capturedMail = mailCapture.payload as Record<string, unknown> | undefined;
    assert.ok(capturedMail);
    assert.deepEqual(capturedMail.to, [email]);
    const html = String(capturedMail.html);
    const link = html.match(/href="([^"]+)"/)?.[1];
    assert.ok(link, "password reset email must contain a link");
    const firstToken = new URL(link).searchParams.get("resetPassword");
    assert.ok(firstToken);
    assert.equal(JSON.stringify(resetResponseBody).includes(firstToken), false);

    const secondResetRequest = await fetch(`${origin}/api/auth/password-reset/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email }),
    });
    assert.equal(secondResetRequest.status, 202);
    const secondMail = mailCapture.payload as Record<string, unknown> | undefined;
    assert.ok(secondMail);
    const secondLink = String(secondMail.html).match(/href="([^"]+)"/)?.[1];
    assert.ok(secondLink);
    const token = new URL(secondLink).searchParams.get("resetPassword");
    assert.ok(token);
    assert.notEqual(token, firstToken);

    const staleToken = await fetch(`${origin}/api/auth/password-reset/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ token: firstToken, password: newPassword }),
    });
    assert.equal(staleToken.status, 404);

    const confirmed = await fetch(`${origin}/api/auth/password-reset/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ token, password: newPassword }),
    });
    assert.equal(confirmed.status, 200);

    const replay = await fetch(`${origin}/api/auth/password-reset/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ token, password: "Another-new-password-2026!" }),
    });
    assert.equal(replay.status, 404);

    const revokedSession = await fetch(`${origin}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(revokedSession.status, 401);

    const oldPasswordLogin = await fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password: oldPassword, organizationSlug: slug }),
    });
    assert.equal(oldPasswordLogin.status, 401);

    const newPasswordLogin = await fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password: newPassword, organizationSlug: slug }),
    });
    assert.equal(newPasswordLogin.status, 200);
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
