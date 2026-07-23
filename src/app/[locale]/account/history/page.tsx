import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AccountService, type HistoryLocale, type HistoryMode } from "@/application/account-service";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { AccountNav } from "@/components/account-nav";
import { publicAccountsEnabled } from "@/server/public-accounts";

export const dynamic = "force-dynamic";

export default async function HistoryPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ mode?: string; language?: string; page?: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  const query = await searchParams;
  const mode = ["classic", "quick-rush", "daily"].includes(query.mode ?? "") ? query.mode as HistoryMode : undefined;
  const language = ["tr", "en"].includes(query.language ?? "") ? query.language as HistoryLocale : undefined;
  let session;
  try { session = await getServerSession(); } catch { return <main className="shell inner-page"><p role="alert">{copy.unavailable}</p></main>; }
  if (!session) redirect(`/${locale}/sign-in?returnTo=${encodeURIComponent(`/${locale}/account/history`)}`);
  let history;
  try { history = await new AccountService(getPrisma()).history(session.user.id, { mode, locale: language, page: Number(query.page) || 1 }); }
  catch { return <main className="shell inner-page"><p role="alert">{copy.unavailable}</p></main>; }
  const href = (page: number) => `/${locale}/account/history?${new URLSearchParams({ ...(mode ? { mode } : {}), ...(language ? { language } : {}), page: String(page) })}`;
  return <main className="shell inner-page account-page"><AccountNav locale={locale} copy={copy} /><header className="page-heading"><p className="eyebrow"><Link href={`/${locale}/account`}>{copy.overviewTitle}</Link></p><h1>{copy.history}</h1></header>
    <form className="history-filters" method="get"><label>{copy.allModes}<select name="mode" defaultValue={mode ?? ""}><option value="">{copy.allModes}</option><option value="classic">{copy.classic}</option><option value="quick-rush">{copy.quickRush}</option><option value="daily">{copy.daily}</option></select></label><label>{copy.allLocales}<select name="language" defaultValue={language ?? ""}><option value="">{copy.allLocales}</option><option value="en">{copy.englishLanguage}</option><option value="tr">{copy.turkishLanguage}</option></select></label><button className="button button-secondary" type="submit">{copy.filter}</button></form>
    {history.items.length === 0 ? <p className="empty-state">{copy.noGames}</p> : <ol className="history-list">{history.items.map((item) => <li key={`${item.mode}:${item.id}`}><div><strong>{copy[item.mode === "quick-rush" ? "quickRush" : item.mode]}</strong><span>{item.locale.toUpperCase()} · {item.detail}</span></div><div><strong>{copy.score}: {item.score}</strong><time dateTime={item.completedAt}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.completedAt))}</time></div></li>)}</ol>}
    <nav className="pagination" aria-label={copy.history}>{history.page > 1 && <Link className="button button-secondary" href={href(history.page - 1)}>{copy.previousPage}</Link>}{history.hasNext && <Link className="button button-secondary" href={href(history.page + 1)}>{copy.nextPage}</Link>}</nav>
  </main>;
}
