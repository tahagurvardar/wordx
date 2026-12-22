import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { publicAccountsEnabled } from "@/server/public-accounts";
import { getServerSession } from "@/server/session";

export default async function VerificationResultPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string; error?: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  const query = await searchParams;
  const session = await getServerSession();
  const message = query.error === "TOKEN_EXPIRED" ? copy.verificationLinkExpired
    : !query.error && query.status === "verified" ? copy.emailVerified : copy.invalidVerificationLink;
  return <main className="shell inner-page auth-page">
    <section className="auth-panel">
      <h1>{message}</h1>
      <Link className="button button-primary" href={`/${locale}/${session ? "account" : "sign-in"}`}>
        {session ? copy.overviewNav : copy.signIn}
      </Link>
    </section>
  </main>;
}
