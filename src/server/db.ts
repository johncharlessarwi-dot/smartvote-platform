import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { smartVotePrisma?: PrismaClient };

export const databaseConfigured = Boolean(process.env.DATABASE_URL);

export const prisma =
  globalForPrisma.smartVotePrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.smartVotePrisma = prisma;
}
