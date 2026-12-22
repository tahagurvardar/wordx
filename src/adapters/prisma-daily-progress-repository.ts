import { DailyAttemptSource, Prisma, type PrismaClient } from "@prisma/client";
import { GAME_CONFIG } from "@/config/game";
import { resolveDailyPack } from "@/content/pack-registry";
import { getServerEnvironment } from "@/server/env";
import { summarizeDailyProgress } from "@/domain/daily-progress";
import type { DailyCompletionRecord, DailyProgressRepository, DailyProgressSummary } from "@/domain/repositories";
import type { SupportedLocale } from "@/domain/types";
import { processProgressionTx } from "@/application/progression-service";

const language = (locale: SupportedLocale) => locale === "tr" ? "TR" as const : "EN" as const;
const dateValue = (date: string) => new Date(`${date}T00:00:00.000Z`);
const challengeVersion = (record: Pick<DailyCompletionRecord, "rulesVersion" | "contentVersion">) => `${record.rulesVersion}:${record.contentVersion}`;

export class PrismaDailyProgressRepository implements DailyProgressRepository {
  constructor(private readonly prisma: PrismaClient, private readonly userId: string) {}

  async hasOfficialCompletion(locale: SupportedLocale, date: string): Promise<boolean> {
    const pack = resolveDailyPack(dateValue(date), getServerEnvironment().contentPreview).version;
    return this.hasCompletion(locale, date, `${GAME_CONFIG.daily.rulesVersion}:${pack}`);
  }

  async hasCompletion(locale: SupportedLocale, date: string, version: string): Promise<boolean> {
    return (await this.prisma.dailyAttempt.count({ where: {
      userId: this.userId, language: language(locale), date: dateValue(date),
      challengeVersion: { in: [version, "owned:" + version] },
    } })) > 0;
  }

  async read(locale: SupportedLocale, verifiedOnly = false): Promise<DailyProgressSummary> {
    const attempts = await this.prisma.dailyAttempt.findMany({
      where: { userId: this.userId, language: language(locale), verified: verifiedOnly ? true : undefined },
      include: { rounds: { orderBy: { position: "asc" } } },
      orderBy: { date: "desc" },
      take: GAME_CONFIG.daily.progressHistoryLimit,
    });
    return summarizeDailyProgress(attempts.map((attempt) => ({
      schemaVersion: 1,
      locale,
      date: attempt.date.toISOString().slice(0, 10),
      challengeNumber: attempt.challengeNumber,
      score: attempt.score,
      correctRounds: attempt.correctCount,
      timedOutRounds: attempt.timedOutCount,
      incorrectGuesses: attempt.incorrectCount,
      revealsUsed: attempt.revealCount,
      revealRound: attempt.revealRound,
      bestCombo: attempt.bestCombo,
      averageCorrectMilliseconds: attempt.averageCorrectMs,
      completedAt: attempt.completedAt.toISOString(),
      rulesVersion: attempt.rulesVersion,
      contentVersion: attempt.contentVersion,
      rounds: attempt.rounds.map((round) => ({
        wordId: round.wordId,
        outcome: round.outcome === "correct" ? "correct" as const : "timed-out" as const,
        responseMilliseconds: round.responseMs,
        incorrectGuesses: round.incorrectGuesses,
        revealUsed: round.revealUsed,
        score: {
          base: round.baseScore,
          revealPenalty: round.revealPenalty,
          incorrectGuessPenalty: round.incorrectPenalty,
          timeBonus: round.timeBonus,
          comboBonus: round.comboBonus,
          riskMultiplier: round.outcome === "correct" ? 1 : 0,
          total: round.score,
        },
      })),
    })));
  }

  async save(record: DailyCompletionRecord): Promise<DailyProgressSummary> {
    await this.saveWithSource(record, DailyAttemptSource.SERVER_PLAY);
    return this.read(record.locale);
  }

  async insert(tx: Prisma.TransactionClient, record: DailyCompletionRecord, source: DailyAttemptSource, version = challengeVersion(record)) {
    const attempt = await tx.dailyAttempt.create({ data: {
      userId: this.userId, date: dateValue(record.date), language: language(record.locale),
    challengeVersion: version,
    verified: source === DailyAttemptSource.SERVER_PLAY,
    idempotencyKey: `daily:${record.date}:${record.locale}:${version}`,
    challengeNumber: record.challengeNumber,
    rulesVersion: record.rulesVersion,
    contentVersion: record.contentVersion,
    source,
    score: record.score,
    correctCount: record.correctRounds,
    timedOutCount: record.timedOutRounds,
    incorrectCount: record.incorrectGuesses,
    revealCount: record.revealsUsed,
    revealRound: record.revealRound,
    bestCombo: record.bestCombo,
    averageCorrectMs: record.averageCorrectMilliseconds,
    completedAt: new Date(record.completedAt),
    rounds: { create: record.rounds.map((round, index) => ({
      position: index + 1,
      wordId: round.wordId,
      outcome: round.outcome,
      responseMs: round.responseMilliseconds,
      incorrectGuesses: round.incorrectGuesses,
      revealUsed: round.revealUsed,
      baseScore: round.score.base,
      revealPenalty: round.score.revealPenalty,
      incorrectPenalty: round.score.incorrectGuessPenalty,
      timeBonus: round.score.timeBonus,
      comboBonus: round.score.comboBonus,
      score: round.score.total,
    })) },
    }});
    if (source === DailyAttemptSource.SERVER_PLAY) await processProgressionTx(tx, this.userId, "DAILY_CHALLENGE", attempt.id);
  }

  async saveWithSource(record: DailyCompletionRecord, source: DailyAttemptSource): Promise<{ created: boolean }> {
    const identity = {
      userId: this.userId,
      date: dateValue(record.date),
      language: language(record.locale),
      challengeVersion: challengeVersion(record),
    };
    try {
      await this.prisma.$transaction(async (tx) => {
        await this.insert(tx, record, source);
      });
      return { created: true };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const attempt = await this.prisma.dailyAttempt.findUniqueOrThrow({
          where: { userId_date_language_challengeVersion: identity },
        });
        if (source === DailyAttemptSource.SERVER_PLAY && attempt.source === DailyAttemptSource.SERVER_PLAY && attempt.verified) {
          await this.prisma.$transaction((tx) => processProgressionTx(tx, this.userId, "DAILY_CHALLENGE", attempt.id));
        }
        return { created: false };
      }
      throw error;
    }
  }
}
