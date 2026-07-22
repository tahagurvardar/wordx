import { PrismaClient } from "@prisma/client";

const globalDatabase = globalThis as unknown as { wordxPrisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  if (!globalDatabase.wordxPrisma) {
    globalDatabase.wordxPrisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error"] : [],
    });
  }
  return globalDatabase.wordxPrisma;
}
