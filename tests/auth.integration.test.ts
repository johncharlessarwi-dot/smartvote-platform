import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import test from "node:test";
import { authRouter } from "../src/server/auth";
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

    const app = express();
    app.use(express.json());
    app.use("/api", authRouter);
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
    if (userId) {
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    await prisma.$disconnect();
    if (previousAppOrigin === undefined) delete process.env.APP_ORIGIN;
    else process.env.APP_ORIGIN = previousAppOrigin;
  }
});
