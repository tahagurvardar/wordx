import type { Language, PrismaClient } from "@prisma/client";

export type HistoryMode = "classic" | "quick-rush" | "daily";
export type HistoryLocale = "tr" | "en";

export interface HistoryItem {
  id: string;
  mode: HistoryMode;
  locale: HistoryLocale;
  score: number;
  completedAt: string;
  detail: string;
}

const localeValue = (language: Language): HistoryLocale => language === "TR" ? "tr" : "en";

function calculateStreaks(dates: Date[]) {
  const days = [...new Set(dates.map((date) => date.toISOString().slice(0, 10)))].sort();
  let current = 0;
  let best = 0;
  let previous: number | null = null;
  for (const day of days) {
    const value = Date.parse(`${day}T00:00:00.000Z`);
    current = previous !== null && value - previous === 86_400_000 ? current + 1 : 1;
    best = Math.max(best, current);
    previous = value;
  }
  return { current, best };
}

export class AccountService {
  constructor(private readonly prisma: PrismaClient) {}

  async overview(userId: string) {
    const [user, classic, quick, daily] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, emailVerified: true, createdAt: true, preferredLocale: true } }),
      this.prisma.classicGameResult.aggregate({ where: { userId, verified: true }, _count: true, _max: { score: true } }),
      this.prisma.quickRushGameResult.aggregate({ where: { userId, verified: true }, _count: true, _max: { score: true } }),
      this.prisma.dailyAttempt.findMany({ where: { userId, verified: true }, orderBy: { date: "asc" }, select: { date: true, language: true } }),
    ]);
    const streak = (target: Language) => calculateStreaks(daily.filter((entry) => entry.language === target).map((entry) => entry.date));
    const tr = streak("TR");
    const en = streak("EN");
    return {
      email: user.email,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt.toISOString(),
      preferredLocale: user.preferredLocale ? localeValue(user.preferredLocale) : null,
      totalCompleted: classic._count + quick._count + daily.length,
      classicPlayed: classic._count,
      quickRushPlayed: quick._count,
      dailyCompleted: daily.length,
      bestClassicScore: classic._max.score,
      bestQuickRushScore: quick._max.score,
      streaks: { tr, en },
    };
  }

  async history(userId: string, options: { mode?: HistoryMode; locale?: HistoryLocale; page?: number }) {
    const take = 20;
    const page = Math.max(1, Math.min(options.page ?? 1, 100));
    const language = options.locale ? (options.locale === "tr" ? "TR" : "EN") : undefined;
    const skip = (page - 1) * take;
    const classic = !options.mode || options.mode === "classic" ? await this.prisma.classicGameResult.findMany({ where: { userId, language }, orderBy: { completedAt: "desc" }, take: take + skip, select: { id: true, language: true, score: true, completedAt: true, correctCount: true } }) : [];
    const quick = !options.mode || options.mode === "quick-rush" ? await this.prisma.quickRushGameResult.findMany({ where: { userId, language }, orderBy: { completedAt: "desc" }, take: take + skip, select: { id: true, language: true, score: true, completedAt: true, correctCount: true } }) : [];
    const daily = !options.mode || options.mode === "daily" ? await this.prisma.dailyAttempt.findMany({ where: { userId, language }, orderBy: { completedAt: "desc" }, take: take + skip, select: { id: true, language: true, score: true, completedAt: true, correctCount: true } }) : [];
    const items: HistoryItem[] = [
      ...classic.map((item) => ({ id: item.id, mode: "classic" as const, locale: localeValue(item.language), score: item.score, completedAt: item.completedAt.toISOString(), detail: `${item.correctCount}/10` })),
      ...quick.map((item) => ({ id: item.id, mode: "quick-rush" as const, locale: localeValue(item.language), score: item.score, completedAt: item.completedAt.toISOString(), detail: `${item.correctCount}` })),
      ...daily.map((item) => ({ id: item.id, mode: "daily" as const, locale: localeValue(item.language), score: item.score, completedAt: item.completedAt.toISOString(), detail: `${item.correctCount}/5` })),
    ].sort((left, right) => right.completedAt.localeCompare(left.completedAt));
    return { items: items.slice(skip, skip + take), page, hasNext: items.length > skip + take };
  }
}
