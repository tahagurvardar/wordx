import { notFound, redirect } from "next/navigation";
import { AccountNav } from "@/components/account-nav";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { PrivacyControls } from "@/components/privacy-controls";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { getServerSession } from "@/server/session";
import { publicAccountsEnabled } from "@/server/public-accounts";

export const dynamic = "force-dynamic";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  let session;
  try { session = await getServerSession(); } catch { return <main className="shell inner-page"><p role="alert">{copy.unavailable}</p></main>; }
  if (!session) redirect(`/${locale}/sign-in?returnTo=${encodeURIComponent(`/${locale}/account/privacy`)}`);
  return <main className="shell inner-page account-page"><AccountNav locale={locale} copy={copy} /><header className="page-heading"><p className="eyebrow">{session.user.email}</p><h1>{copy.privacy}</h1></header><PrivacyControls locale={locale} copy={copy} /></main>;
}
