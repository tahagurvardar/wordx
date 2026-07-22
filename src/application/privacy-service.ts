import type { PrismaClient } from "@prisma/client";

const MAX_EXPORT_RESULTS = 10_000;

export class PrivacyService {
  constructor(private readonly prisma: PrismaClient) {}

  async exportForUser(userId: string, generatedAt = new Date()) {
    const [user, classic, quickRush, daily, progression, achievements] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, name: true, email: true, emailVerified: true, role: true, preferredLocale: true, createdAt: true, updatedAt: true } }),
      this.prisma.classicGameResult.findMany({ where: { userId }, orderBy: [{ completedAt: "asc" }, { id: "asc" }], take: MAX_EXPORT_RESULTS, include: { rounds: { orderBy: { position: "asc" } } } }),
      this.prisma.quickRushGameResult.findMany({ where: { userId }, orderBy: [{ completedAt: "asc" }, { id: "asc" }], take: MAX_EXPORT_RESULTS, include: { words: { orderBy: { position: "asc" } } } }),
      this.prisma.dailyAttempt.findMany({ where: { userId }, orderBy: [{ completedAt: "asc" }, { id: "asc" }], take: MAX_EXPORT_RESULTS, include: { rounds: { orderBy: { position: "asc" } } } }),
      this.prisma.progressionLedgerEntry.findMany({ where: { userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: MAX_EXPORT_RESULTS }),
      this.prisma.achievementUnlock.findMany({ where: { userId }, orderBy: [{ unlockedAt: "asc" }, { id: "asc" }] }),
    ]);
    const serverDaily = daily.filter((item) => item.source === "SERVER_PLAY");
    return {
      schemaVersion: 1,
      generatedAt: generatedAt.toISOString(),
      account: { id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified, role: user.role, createdAt: user.createdAt.toISOString(), updatedAt: user.updatedAt.toISOString() },
      preferences: { preferredLocale: user.preferredLocale },
      statistics: {
        classicCompleted: classic.length, quickRushCompleted: quickRush.length,
        officialDailyCompleted: serverDaily.length, importedDailyRecords: daily.length - serverDaily.length,
        totalXp: progression.reduce((sum, entry) => sum + entry.xpAmount, 0), achievementsUnlocked: achievements.length,
      },
      classicResults: classic,
      quickRushResults: quickRush,
      dailyAttempts: serverDaily,
      importedDailyRecords: daily.filter((item) => item.source === "GUEST_IMPORT"),
      progressionLedgerEntries: progression,
      achievementUnlocks: achievements,
    };
  }
}
