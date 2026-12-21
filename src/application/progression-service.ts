import { type AchievementKey, type Prisma, type PrismaClient, type ProgressionSourceType } from "@prisma/client";
import { ACHIEVEMENTS, calculateLevelProgress, classicCompletionXp, dailyCompletionXp, eligibleAchievementKeys, quickRushCompletionXp, SOURCE_REASON } from "@/domain/progression";

type Db = PrismaClient | Prisma.TransactionClient;

export class ProgressionSourceError extends Error {}

function streaks(dates: Date[]) {
  const days = [...new Set(dates.map((date) => date.toISOString().slice(0, 10)))].sort();
  let current = 0;
  let longest = 0;
  let previous: number | null = null;
  for (const day of days) {
    const value = Date.parse(`${day}T00:00:00.000Z`);
    current = previous !== null && value - previous === 86_400_000 ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = value;
  }
  return { ending: current, longest };
}

async function achievementFacts(db: Db, userId: string) {
  const [classicCompleted, quickRushCompleted, daily, perfectClassic, allWords] = await Promise.all([
    db.classicGameResult.count({ where: { verified: true, userId } }),
    db.quickRushGameResult.count({ where: { verified: true, userId } }),
    db.dailyAttempt.findMany({ where: { verified: true, userId, source: "SERVER_PLAY" }, select: { date: true } }),
    db.classicGameResult.count({ where: { verified: true, userId, correctCount: 10 } }),
    db.quickRushGameResult.count({ where: { verified: true, userId, completionReason: "pool_completed", correctCount: { gt: 0 }, words: { every: { outcome: "correct" } } } }),
  ]);
  return { classicCompleted, quickRushCompleted, dailyCompleted: daily.length, longestDailyStreak: streaks(daily.map((item) => item.date)).longest,
    hasPerfectClassic: perfectClassic > 0, hasQuickRushAllWords: allWords > 0 };
}

async function unlockEligible(db: Db, userId: string): Promise<number> {
  const keys = eligibleAchievementKeys(await achievementFacts(db, userId));
  if (!keys.length) return 0;
  const restored = await db.achievementUnlock.updateMany({
    where: { userId, key: { in: keys }, verified: false },
    data: { verified: true, unlockedAt: new Date() },
  });
  const created = await db.achievementUnlock.createMany({
    data: keys.map((key) => ({ userId, key, verified: true })), skipDuplicates: true,
  });
  return restored.count + created.count;
}

export async function processProgressionTx(db: Db, userId: string, sourceType: ProgressionSourceType, sourceId: string) {
  let xpAmount: number;
  if (sourceType === "CLASSIC") {
    const result = await db.classicGameResult.findFirst({ where: { verified: true, id: sourceId, userId }, select: { correctCount: true } });
    if (!result) throw new ProgressionSourceError("Classic result is missing or not owned by the user.");
    xpAmount = classicCompletionXp(result.correctCount);
  } else if (sourceType === "QUICK_RUSH") {
    const result = await db.quickRushGameResult.findFirst({ where: { verified: true, id: sourceId, userId }, select: { correctCount: true } });
    if (!result) throw new ProgressionSourceError("Quick Rush result is missing or not owned by the user.");
    xpAmount = quickRushCompletionXp(result.correctCount);
  } else {
    const result = await db.dailyAttempt.findFirst({ where: { verified: true, id: sourceId, userId, source: "SERVER_PLAY" }, select: { correctCount: true, language: true, date: true } });
    if (!result) throw new ProgressionSourceError("Daily result is missing, untrusted, or not owned by the user.");
    const dates = await db.dailyAttempt.findMany({ where: { verified: true, userId, source: "SERVER_PLAY", language: result.language, date: { lte: result.date } }, select: { date: true } });
    xpAmount = dailyCompletionXp(result.correctCount, streaks(dates.map((item) => item.date)).ending);
  }
  const inserted = await db.progressionLedgerEntry.createMany({
    data: [{ verified: true, userId, sourceType, sourceId, xpAmount, reason: SOURCE_REASON[sourceType] }], skipDuplicates: true,
  });
  const achievementsUnlocked = await unlockEligible(db, userId);
  return { awarded: inserted.count === 1, xpAmount: inserted.count === 1 ? xpAmount : 0, achievementsUnlocked };
}

export interface ReconciliationReport {
  trustedResults: number;
  ledgerEntries: number;
  missingSources: { sourceType: ProgressionSourceType; sourceId: string }[];
  orphanLedgerEntryIds: string[];
  missingAchievements: AchievementKey[];
}

export class ProgressionService {
  constructor(private readonly prisma: PrismaClient) {}

  async process(userId: string, sourceType: ProgressionSourceType, sourceId: string) {
    return this.prisma.$transaction((tx) => processProgressionTx(tx, userId, sourceType, sourceId));
  }

  async dashboard(userId: string) {
    const [total, entries, unlocks, classic, quick, daily] = await Promise.all([
      this.prisma.progressionLedgerEntry.aggregate({ where: { verified: true, userId }, _sum: { xpAmount: true } }),
      this.prisma.progressionLedgerEntry.findMany({ where: { verified: true, userId }, orderBy: { createdAt: "desc" }, take: 20 }),
      this.prisma.achievementUnlock.findMany({ where: { verified: true, userId }, orderBy: { unlockedAt: "desc" } }),
      this.prisma.classicGameResult.count({ where: { verified: true, userId } }), this.prisma.quickRushGameResult.count({ where: { verified: true, userId } }),
      this.prisma.dailyAttempt.count({ where: { verified: true, userId, source: "SERVER_PLAY" } }),
    ]);
    const unlocked = new Map(unlocks.map((item) => [item.key, item.unlockedAt.toISOString()]));
    return {
      level: calculateLevelProgress(total._sum.xpAmount ?? 0), trustedCompletedGames: classic + quick + daily,
      achievements: ACHIEVEMENTS.map((definition) => ({ ...definition, unlockedAt: unlocked.get(definition.key) ?? null })),
      recent: entries.map((entry) => ({ id: entry.id, sourceType: entry.sourceType, reason: entry.reason, xpAmount: entry.xpAmount, createdAt: entry.createdAt.toISOString() })),
    };
  }

  async reconcile(userId: string): Promise<ReconciliationReport> {
    const [classic, quick, daily, ledger, unlocks, facts] = await Promise.all([
      this.prisma.classicGameResult.findMany({ where: { verified: true, userId }, select: { id: true } }),
      this.prisma.quickRushGameResult.findMany({ where: { verified: true, userId }, select: { id: true } }),
      this.prisma.dailyAttempt.findMany({ where: { verified: true, userId, source: "SERVER_PLAY" }, select: { id: true } }),
      this.prisma.progressionLedgerEntry.findMany({ where: { verified: true, userId }, select: { id: true, sourceType: true, sourceId: true } }),
      this.prisma.achievementUnlock.findMany({ where: { verified: true, userId }, select: { key: true } }), achievementFacts(this.prisma, userId),
    ]);
    const expected = new Map<string, { sourceType: ProgressionSourceType; sourceId: string }>();
    for (const item of classic) expected.set(`CLASSIC:${item.id}`, { sourceType: "CLASSIC", sourceId: item.id });
    for (const item of quick) expected.set(`QUICK_RUSH:${item.id}`, { sourceType: "QUICK_RUSH", sourceId: item.id });
    for (const item of daily) expected.set(`DAILY_CHALLENGE:${item.id}`, { sourceType: "DAILY_CHALLENGE", sourceId: item.id });
    const actual = new Map(ledger.map((item) => [`${item.sourceType}:${item.sourceId}`, item.id]));
    const eligible = eligibleAchievementKeys(facts);
    const unlocked = new Set(unlocks.map((item) => item.key));
    return { trustedResults: expected.size, ledgerEntries: ledger.length,
      missingSources: [...expected].filter(([key]) => !actual.has(key)).map(([, source]) => source),
      orphanLedgerEntryIds: ledger.filter((item) => !expected.has(`${item.sourceType}:${item.sourceId}`)).map((item) => item.id),
      missingAchievements: eligible.filter((key) => !unlocked.has(key)) };
  }

  async rebuild(userId: string, apply: boolean, repairLimit?: number) {
    if (repairLimit !== undefined && (!Number.isSafeInteger(repairLimit) || repairLimit < 0)) {
      throw new RangeError("Invalid repair limit");
    }
    const before = await this.reconcile(userId);
    const planned = before.missingSources.slice(0, repairLimit);
    if (apply) {
      for (const source of planned) await this.process(userId, source.sourceType, source.sourceId);
      await this.prisma.$transaction((tx) => unlockEligible(tx, userId));
    }
    return { before, after: apply ? await this.reconcile(userId) : before, applied: apply, plannedRepairs: planned.length };
  }
}
