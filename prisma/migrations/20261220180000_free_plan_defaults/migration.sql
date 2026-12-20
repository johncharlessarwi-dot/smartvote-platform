-- Give every existing organization an explicit FREE subscription, with no trial or billing state.
INSERT INTO "Subscription" ("id", "organizationId", "plan", "status", "createdAt", "updatedAt")
SELECT 'free_backfill_' || md5(o."id"), o."id", 'FREE'::"SubscriptionPlan", 'ACTIVE'::"SubscriptionStatus", NOW(), NOW()
FROM "Organization" o LEFT JOIN "Subscription" s ON s."organizationId" = o."id"
WHERE s."id" IS NULL;
UPDATE "Subscription" SET "status" = 'ACTIVE'::"SubscriptionStatus" WHERE "plan" = 'FREE'::"SubscriptionPlan";
ALTER TABLE "Subscription" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';
