import { notFound } from "next/navigation";
import { PlayPage } from "@/components/play-page";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { publicAccountsEnabled } from "@/server/public-accounts";

export default async function LocalizedPlayPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  return <PlayPage dictionary={getDictionary(locale)} locale={locale} publicAccountsEnabled={publicAccountsEnabled()} />;
}
