import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing-page";
import { getDictionary, isSupportedLocale, supportedLocales } from "@/i18n/dictionaries";

export function generateStaticParams() {
  return supportedLocales.map((locale) => ({ locale }));
}

export default async function LocalizedLandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  return <LandingPage locale={locale} dictionary={getDictionary(locale)} />;
}
