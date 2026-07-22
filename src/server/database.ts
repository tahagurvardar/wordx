import { PrismaClient } from "@prisma/client";
import { getServerEnvironment } from "@/server/env";

const globalDatabase = globalThis as unknown as { wordxPrisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  if (!globalDatabase.wordxPrisma) {
    globalDatabase.wordxPrisma = new PrismaClient({
      log: getServerEnvironment().nodeEnv === "development" ? ["error"] : [],
    });
  }
  return globalDatabase.wordxPrisma;
}
