import { notFound, redirect } from "next/navigation";
import { SessionService } from "@/application/session-service";
import { AccountNav } from "@/components/account-nav";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { SecuritySessions } from "@/components/security-sessions";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { publicAccountsEnabled } from "@/server/public-accounts";

export const dynamic = "force-dynamic";

export default async function SecurityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  let session;
  try { session = await getServerSession(); } catch { return <main className="shell inner-page"><p role="alert">{copy.unavailable}</p></main>; }
  if (!session) redirect(`/${locale}/sign-in?returnTo=${encodeURIComponent(`/${locale}/account/security`)}`);
  let sessions;
  try { sessions = await new SessionService(getPrisma()).list(session.user.id, session.session.id); }
  catch { return <main className="shell inner-page"><p role="alert">{copy.unavailable}</p></main>; }
  return <main className="shell inner-page account-page"><AccountNav locale={locale} copy={copy} /><header className="page-heading"><p className="eyebrow">{session.user.email}</p><h1>{copy.security}</h1><p>{copy.securityIntro}</p></header><section className="account-card" aria-labelledby="sessions-title"><h2 id="sessions-title">{copy.activeSessions}</h2><SecuritySessions locale={locale} initial={sessions} copy={copy} /></section></main>;
}
