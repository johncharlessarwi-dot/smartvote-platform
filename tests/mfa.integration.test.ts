import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import test from "node:test";
import { authRouter, requireSession, requireTenantRole } from "../src/server/auth";
import { mfaRouter } from "../src/server/mfa-router";
import { prisma } from "../src/server/db";
import { hashPassword } from "../src/server/password";
import { generateTotpCode } from "../src/server/mfa";

test("privileged-account MFA challenges login, consumes recovery codes and enforces admin enrollment", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 14);
  const slug = `mfa-${suffix}`;
  const email = `owner-${suffix}@example.test`;
  const password = "MFA-owner-password-2026!";
  const previous = {
    appOrigin: process.env.APP_ORIGIN,
    encryptionKey: process.env.MFA_ENCRYPTION_KEY,
    requireAdminMfa: process.env.REQUIRE_ADMIN_MFA,
  };
  let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;
  let organizationId = "";
  let userId = "";

  try {
    process.env.MFA_ENCRYPTION_KEY = "a".repeat(64);
    process.env.REQUIRE_ADMIN_MFA = "true";

    const organization = await prisma.organization.create({
      data: {
        name: `MFA Organization ${suffix}`,
        slug,
        type: "OTHER",
        status: "ACTIVE",
        contactEmail: email,
      },
    });
    organizationId = organization.id;

    const user = await prisma.user.create({
      data: {
        fullName: "MFA Owner",
        email,
        passwordHash: await hashPassword(password),
        emailVerifiedAt: new Date(),
      },
    });
    userId = user.id;
    await prisma.membership.create({
      data: { userId, organizationId, role: "OWNER", status: "ACTIVE" },
    });

    const protectedRouter = express.Router();
    protectedRouter.post("/test/admin-action", requireSession, requireTenantRole("OWNER"), (_req, res) => {
      res.status(204).end();
    });

    const app = express();
    app.use(express.json());
    app.use("/api", authRouter);
    app.use("/api", mfaRouter);
    app.use("/api", protectedRouter);
    server = app.listen(0);
    await new Promise<void>((resolve, reject) => {
      server!.once("listening", resolve);
      server!.once("error", reject);
    });
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    process.env.APP_ORIGIN = origin;

    const login = async (mfaCode?: string) => fetch(`${origin}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password, organizationSlug: slug, ...(mfaCode ? { mfaCode } : {}) }),
    });
    const firstLogin = await login();
    assert.equal(firstLogin.status, 200);
    const firstCookieHeader = firstLogin.headers.get("set-cookie");
    assert.ok(firstCookieHeader);
    const firstCookie = firstCookieHeader.split(";")[0];

    const secondLogin = await login();
    assert.equal(secondLogin.status, 200);
    const secondCookieHeader = secondLogin.headers.get("set-cookie");
    assert.ok(secondCookieHeader);
    const secondCookie = secondCookieHeader.split(";")[0];

    const blockedAdminAction = await fetch(`${origin}/api/test/admin-action`, {
      method: "POST",
      headers: { Cookie: firstCookie, Origin: origin },
    });
    assert.equal(blockedAdminAction.status, 403);
    assert.equal((await blockedAdminAction.json() as { code: string }).code, "MFA_SETUP_REQUIRED");

    const setup = await fetch(`${origin}/api/auth/mfa/setup`, {
      method: "POST",
      headers: { Cookie: firstCookie, Origin: origin },
    });
    assert.equal(setup.status, 201);
    const setupBody = await setup.json() as { secret: string; otpauthUri: string };
    assert.ok(setupBody.otpauthUri.startsWith("otpauth://totp/"));

    const enabled = await fetch(`${origin}/api/auth/mfa/enable`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: firstCookie, Origin: origin },
      body: JSON.stringify({ code: generateTotpCode(setupBody.secret) }),
    });
    assert.equal(enabled.status, 200);
    const enabledBody = await enabled.json() as { enabled: boolean; recoveryCodes: string[] };
    assert.equal(enabledBody.enabled, true);
    assert.equal(enabledBody.recoveryCodes.length, 10);

    const secondSession = await fetch(`${origin}/api/auth/me`, {
      headers: { Cookie: secondCookie },
    });
    assert.equal(secondSession.status, 401);

    const allowedAdminAction = await fetch(`${origin}/api/test/admin-action`, {
      method: "POST",
      headers: { Cookie: firstCookie, Origin: origin },
    });
    assert.equal(allowedAdminAction.status, 204);

    const enrolledCode = generateTotpCode(setupBody.secret);
    const replayedEnrollmentCode = await login(enrolledCode);
    assert.equal(replayedEnrollmentCode.status, 401);

    const missingCodeLogin = await login();
    assert.equal(missingCodeLogin.status, 401);
    assert.equal((await missingCodeLogin.json() as { code: string }).code, "MFA_REQUIRED");

    const invalidCodeLogin = await login("000000");
    assert.equal(invalidCodeLogin.status, 401);

    const freshTotpCode = generateTotpCode(setupBody.secret, Date.now() + 30_000);
    const totpLogin = await login(freshTotpCode);
    assert.equal(totpLogin.status, 200);

    const recoveryCode = enabledBody.recoveryCodes[0]!;
    const recoveryLogin = await login(recoveryCode);
    assert.equal(recoveryLogin.status, 200);

    const reusedRecoveryCode = await login(recoveryCode);
    assert.equal(reusedRecoveryCode.status, 401);

    const disableRecoveryCode = enabledBody.recoveryCodes[1]!;
    const disabled = await fetch(`${origin}/api/auth/mfa/disable`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: firstCookie, Origin: origin },
      body: JSON.stringify({ code: disableRecoveryCode }),
    });
    assert.equal(disabled.status, 200);

    const blockedAfterDisable = await fetch(`${origin}/api/test/admin-action`, {
      method: "POST",
      headers: { Cookie: firstCookie, Origin: origin },
    });
    assert.equal(blockedAfterDisable.status, 403);
    assert.equal((await blockedAfterDisable.json() as { code: string }).code, "MFA_SETUP_REQUIRED");

    const loginAfterDisable = await login();
    assert.equal(loginAfterDisable.status, 200);
  } finally {
    if (previous.appOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = previous.appOrigin;
    if (previous.encryptionKey === undefined) delete process.env.MFA_ENCRYPTION_KEY;
    else process.env.MFA_ENCRYPTION_KEY = previous.encryptionKey;
    if (previous.requireAdminMfa === undefined) delete process.env.REQUIRE_ADMIN_MFA;
    else process.env.REQUIRE_ADMIN_MFA = previous.requireAdminMfa;

    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    if (organizationId) await prisma.organization.deleteMany({ where: { id: organizationId } });
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
  }
});
