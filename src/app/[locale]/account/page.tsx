import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccountService } from "@/application/account-service";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { AccountSettings } from "@/components/account-settings";
import { GuestImportPanel } from "@/components/guest-import-panel";
import { AccountNav } from "@/components/account-nav";
import { ResendVerification } from "@/components/email-verification";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { publicAccountsEnabled } from "@/server/public-accounts";

export const dynamic = "force-dynamic";

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  let session;
  try { session = await getServerSession(); }
  catch { return <main className="shell inner-page account-page"><p role="alert">{copy.unavailable}</p></main>; }
  if (!session) redirect(`/${locale}/sign-in?returnTo=${encodeURIComponent(`/${locale}/account`)}`);
  let overview;
  let recent;
  try {
    const service = new AccountService(getPrisma());
    [overview, recent] = await Promise.all([service.overview(session.user.id), service.history(session.user.id, { page: 1 })]);
  }
  catch { return <main className="shell inner-page account-page"><p role="alert">{copy.unavailable}</p></main>; }
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(overview.createdAt));
  return <main className="shell inner-page account-page"><AccountNav locale={locale} copy={copy} />
    <header className="page-heading"><p className="eyebrow">{overview.email}</p><h1>{copy.overviewTitle}</h1><p>{copy.overviewIntro}</p><Link className="button button-secondary" href={`/${locale}/account/history`}>{copy.history}</Link></header>
    <section className="account-stats" aria-label={copy.overviewTitle}>
      <div><span>{copy.memberSince}</span><strong>{date}</strong></div><div><span>{copy.totalCompleted}</span><strong>{overview.totalCompleted}</strong></div>
      <div><span>{copy.classicPlayed}</span><strong>{overview.classicPlayed}</strong></div><div><span>{copy.bestClassic}</span><strong>{overview.bestClassicScore ?? "—"}</strong></div>
      <div><span>{copy.quickRushPlayed}</span><strong>{overview.quickRushPlayed}</strong></div><div><span>{copy.bestQuickRush}</span><strong>{overview.bestQuickRushScore ?? "—"}</strong></div>
      <div><span>{copy.dailyCompleted}</span><strong>{overview.dailyCompleted}</strong></div><div><span>{copy.currentStreak} / {copy.bestStreak}</span><strong>TR {overview.streaks.tr.current}/{overview.streaks.tr.best} · EN {overview.streaks.en.current}/{overview.streaks.en.best}</strong></div>
    </section>
    <section className="account-card"><h2>{copy.verifyEmail}</h2><p>{overview.emailVerified ? copy.emailVerified : copy.emailNotVerified}</p>{!overview.emailVerified && <ResendVerification locale={locale} email={overview.email} copy={copy} />}</section>
    <section className="account-card"><h2>{copy.history}</h2>{recent.items.length === 0 ? <p className="empty-state">{copy.noGames}</p> : <ol className="history-list">{recent.items.slice(0, 5).map((item) => <li key={`${item.mode}:${item.id}`}><div><strong>{copy[item.mode === "quick-rush" ? "quickRush" : item.mode]}</strong><span>{item.locale.toUpperCase()} · {item.detail}</span></div><div><strong>{copy.score}: {item.score}</strong><time dateTime={item.completedAt}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(item.completedAt))}</time></div></li>)}</ol>}</section>
    <section className="account-card"><h2>{copy.settings}</h2><AccountSettings locale={locale} initial={overview.preferredLocale} copy={copy} /></section>
    <GuestImportPanel copy={copy} />
  </main>;
}
