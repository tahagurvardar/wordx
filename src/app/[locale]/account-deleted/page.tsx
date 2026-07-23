import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { publicAccountsEnabled } from "@/server/public-accounts";

export default async function AccountDeletedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  return <main className="shell inner-page"><header className="page-heading"><h1>{copy.accountDeleted}</h1><p>{copy.accountDeletedBody}</p><Link className="button button-primary" href={`/${locale}/play`}>{getDictionary(locale).navigation.play}</Link></header></main>;
}
