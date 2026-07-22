import { notFound } from "next/navigation";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { DailyChallengeGame } from "@/components/daily-challenge-game";
import { GAME_CONFIG } from "@/config/game";
import { selectDailyWords } from "@/domain/daily-selection";
import { isSupportedLocale } from "@/i18n/dictionaries";

export const dynamic = "force-dynamic";

export default async function DailyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const repository = new ContentPackWordRepository();
  const pool = await repository.listActive(locale, GAME_CONFIG.daily.contentVersion);
  const selection = selectDailyWords(pool, locale, new Date());
  return <DailyChallengeGame locale={locale} meta={{ date: selection.date, challengeNumber: selection.challengeNumber }} />;
}
