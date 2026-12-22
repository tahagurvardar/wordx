import { notFound } from "next/navigation";
import { resolvePracticePack } from "@/content/pack-registry";
import { getServerEnvironment } from "@/server/env";
import { PlayPage } from "@/components/play-page";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { getServerSession } from "@/server/session";

export default async function LocalizedPlayPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const expanded = resolvePracticePack(new Date(), getServerEnvironment().contentPreview) === "practice-v2";
  return <PlayPage expanded={expanded} dictionary={getDictionary(locale)} locale={locale} signedIn={Boolean(await getServerSession())} />;
}
