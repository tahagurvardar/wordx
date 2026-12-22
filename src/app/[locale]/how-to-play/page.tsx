import { notFound } from "next/navigation";
import { RulesPage } from "@/components/rules-page";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";

export default async function LocalizedRulesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  return <RulesPage dictionary={getDictionary(locale)} locale={locale} />;
}
