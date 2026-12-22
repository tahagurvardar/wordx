import { notFound } from "next/navigation";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { DailyChallengeGame } from "@/components/daily-challenge-game";
import { dailySelectionConfig } from "@/content/pack-registry";
import { getServerEnvironment } from "@/server/env";
import { selectDailyWords } from "@/domain/daily-selection";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";

export const dynamic = "force-dynamic";

export default async function DailyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const now = new Date();
  const preview = getServerEnvironment().contentPreview;
  const config = dailySelectionConfig(now, preview);
  const pool = await new ContentPackWordRepository(preview).listActive(locale, config.contentVersion);
  const selection = selectDailyWords(pool, locale, now, config);
  const { progressSaved, savingFailed, deviceLocal } = getDictionary(locale).account;
  return <DailyChallengeGame locale={locale} meta={{ date: selection.date, challengeNumber: selection.challengeNumber }} accountCopy={{ progressSaved, savingFailed, deviceLocal }} />;
}
