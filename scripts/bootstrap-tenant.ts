import "dotenv/config";
import { PrismaClient, type OrganizationType } from "@prisma/client";
import { hashPassword, validatePasswordPolicy } from "../src/server/password";

const prisma = new PrismaClient();

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

async function main(): Promise<void> {
  const name = required("BOOTSTRAP_ORG_NAME");
  const slug = required("BOOTSTRAP_ORG_SLUG").toLowerCase();
  const type = required("BOOTSTRAP_ORG_TYPE").toUpperCase() as OrganizationType;
  const contactEmail = required("BOOTSTRAP_ADMIN_EMAIL").toLowerCase();
  const fullName = required("BOOTSTRAP_ADMIN_NAME");
  const password = required("BOOTSTRAP_ADMIN_PASSWORD");

  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) {
    throw new Error("BOOTSTRAP_ORG_SLUG must be a lowercase URL-safe slug.");
  }
  if (!["UNIVERSITY", "COMPANY", "NGO", "OTHER"].includes(type)) {
    throw new Error("BOOTSTRAP_ORG_TYPE must be UNIVERSITY, COMPANY, NGO or OTHER.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new Error("BOOTSTRAP_ADMIN_EMAIL must be a valid email address.");
  }
  if (!validatePasswordPolicy(password)) {
    throw new Error("BOOTSTRAP_ADMIN_PASSWORD must contain 12–256 characters.");
  }

  const passwordHash = await hashPassword(password);
  const organization = await prisma.$transaction(async (transaction) => {
    // Serialize concurrent first-tenant bootstraps so only one can initialize an empty database.
    await transaction.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(881234, 1)) AS bootstrap_lock`;
    const existingOrganizations = await transaction.organization.count();
    if (existingOrganizations > 0) {
      throw new Error("Bootstrap is restricted to an empty database. Use the audited invitation workflow for additional organizations.");
    }

    return transaction.organization.create({
      data: {
        name,
        slug,
        type,
        contactEmail,
        memberships: {
          create: {
            role: "OWNER",
            status: "ACTIVE",
            user: {
              create: {
                fullName,
                email: contactEmail,
                passwordHash,
                emailVerifiedAt: new Date(),
              },
            },
          },
        },
        subscription: { create: { plan: "FREE", status: "TRIALING" } },
      },
      select: { id: true, name: true, slug: true },
    });
  });

  console.log(`Created initial tenant "${organization.slug}" and its owner account.`);
  console.log("Remove the BOOTSTRAP_* environment variables from the runtime after this one-time operation.");
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Tenant bootstrap failed.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
