import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProgressPage } from "@/components/progress-page";
import { getArenaCopy } from "@/i18n/arena";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { publicAccountsEnabled } from "@/server/public-accounts";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isSupportedLocale(locale) ? { title: getArenaCopy(locale).progress.title } : {};
}

export default async function LocalizedProgressPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  return <ProgressPage locale={locale} dictionary={getDictionary(locale)} accountsEnabled={publicAccountsEnabled()} />;
}