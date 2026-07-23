import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDictionary, isSupportedLocale, supportedLocales } from "@/i18n/dictionaries";
import { publicAccountsEnabled } from "@/server/public-accounts";

export function generateStaticParams() {
  return supportedLocales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const dictionary = getDictionary(locale);

  return (
    <div className="site-frame" lang={locale}>
      <SiteHeader locale={locale} dictionary={dictionary} publicAccountsEnabled={publicAccountsEnabled()} />
      {children}
      <SiteFooter dictionary={dictionary} />
    </div>
  );
}
