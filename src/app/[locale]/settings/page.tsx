import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SettingsPage } from "@/components/settings-page";
import { getArenaCopy } from "@/i18n/arena";
import { isSupportedLocale } from "@/i18n/dictionaries";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isSupportedLocale(locale) ? { title: getArenaCopy(locale).settings.title } : {};
}

export default async function LocalizedSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  return <SettingsPage locale={locale} />;
}