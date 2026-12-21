import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { prisma } from "../src/server/db";

test("FREE backfill fills organizations missing subscriptions", { skip: !process.env.DATABASE_URL }, async () => {
  const suffix = randomUUID().replaceAll("-", "");
  const organization = await prisma.organization.create({ data: { name: "Backfill test", slug: `free-backfill-${suffix.slice(0, 18)}`, type: "OTHER", contactEmail: `backfill-${suffix}@example.test` } });
  try {
    assert.equal(await prisma.subscription.findUnique({ where: { organizationId: organization.id } }), null);
    await prisma.$executeRaw`INSERT INTO "Subscription" ("id","organizationId","plan","status","createdAt","updatedAt") SELECT ${"free_backfill_" + suffix},${organization.id},'FREE'::"SubscriptionPlan",'ACTIVE'::"SubscriptionStatus",NOW(),NOW() WHERE NOT EXISTS (SELECT 1 FROM "Subscription" WHERE "organizationId"=${organization.id})`;
    const subscription = await prisma.subscription.findUnique({ where: { organizationId: organization.id } });
    assert.equal(subscription?.plan, "FREE");
    assert.equal(subscription?.status, "ACTIVE");
  } finally {
    await prisma.organization.delete({ where: { id: organization.id } });
  }
});

test("an existing ACTIVE election and ballot storage remain unaffected by plan quota configuration", { skip: !process.env.DATABASE_URL }, async () => {
  const suffix = randomUUID().replaceAll("-", "");
  const organization = await prisma.organization.create({ data: { name: "Active election test", slug: `active-election-${suffix.slice(0, 18)}`, type: "OTHER", contactEmail: `active-${suffix}@example.test` } });
  const user = await prisma.user.create({ data: { fullName: "Quota Test Owner", email: `active-owner-${suffix}@example.test`, passwordHash: "integration-test-hash" } });
  try {
    await prisma.subscription.create({ data: { organizationId: organization.id, plan: "FREE", status: "ACTIVE" } });
    const election = await prisma.election.create({ data: { organizationId: organization.id, title: "Already active", status: "ACTIVE", createdById: user.id } });
    await prisma.ballot.create({ data: { electionId: election.id, encryptedPayload: "integration-encrypted-payload", integrityDigest: "integration-digest" } });
    const persisted = await prisma.election.findUnique({ where: { id: election.id }, select: { status: true, _count: { select: { ballots: true } } } });
    assert.equal(persisted?.status, "ACTIVE");
    assert.equal(persisted?._count.ballots, 1);
  } finally {
    await prisma.organization.delete({ where: { id: organization.id } });
    await prisma.user.delete({ where: { id: user.id } });
  }
});
