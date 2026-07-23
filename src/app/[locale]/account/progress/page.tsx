import { notFound, redirect } from "next/navigation";
import { ProgressionService } from "@/application/progression-service";
import { AccountNav } from "@/components/account-nav";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { getDictionary, isSupportedLocale, type Dictionary } from "@/i18n/dictionaries";
import { getPrisma } from "@/server/database";
import { getServerSession } from "@/server/session";
import { publicAccountsEnabled } from "@/server/public-accounts";

export const dynamic = "force-dynamic";

export default async function ProgressPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  let session;
  try { session = await getServerSession(); } catch { return <main className="shell inner-page"><p role="alert">{copy.unavailable}</p></main>; }
  if (!session) redirect(`/${locale}/sign-in?returnTo=${encodeURIComponent(`/${locale}/account/progress`)}`);
  let progress;
  try { progress = await new ProgressionService(getPrisma()).dashboard(session.user.id); }
  catch { return <main className="shell inner-page"><p role="alert">{copy.unavailable}</p></main>; }
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const label = (key: string) => copy[key as keyof Dictionary["account"]] as string;
  const reason = { CLASSIC_COMPLETION: copy.classicXp, QUICK_RUSH_COMPLETION: copy.quickRushXp, DAILY_COMPLETION: copy.dailyXp } as const;
  const next = progress.level.nextLevelRequiredXp;
  return <main className="shell inner-page account-page"><AccountNav locale={locale} copy={copy} /><header className="page-heading"><p className="eyebrow">{copy.totalTrustedGames}: {number.format(progress.trustedCompletedGames)}</p><h1>{copy.progressTitle}</h1><p>{copy.progressIntro}</p></header>
    <section className="progress-summary" aria-label={copy.progressTitle}><div><span>{copy.level}</span><strong>{progress.level.currentLevel}</strong></div><div><span>{copy.totalXp}</span><strong>{number.format(progress.level.totalXp)}</strong></div><div><span>{next === null ? copy.maximumLevel : copy.xpToNext}</span><strong>{next === null ? "✓" : number.format(next - progress.level.totalXp)}</strong></div></section>
    <section className="account-card"><label htmlFor="level-progress">{copy.level} {progress.level.currentLevel}</label><progress id="level-progress" max={100} value={progress.level.percentageToNextLevel}>{progress.level.percentageToNextLevel}%</progress></section>
    <section className="account-card"><h2>{copy.achievements}</h2><ul className="achievement-grid">{progress.achievements.map((item) => <li key={item.key} data-unlocked={Boolean(item.unlockedAt)}><span aria-hidden="true">{item.unlockedAt ? "◆" : "◇"}</span><div><strong>{label(item.titleKey)}</strong><span>{item.unlockedAt ? copy.unlocked : copy.locked}</span><p>{label(item.conditionKey)}</p>{item.unlockedAt && <time dateTime={item.unlockedAt}>{date.format(new Date(item.unlockedAt))}</time>}</div></li>)}</ul></section>
    <section className="account-card"><h2>{copy.recentXp}</h2>{progress.recent.length ? <ol className="xp-list">{progress.recent.map((item) => <li key={item.id}><div><strong>{reason[item.reason]}</strong><time dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time></div><strong>+{number.format(item.xpAmount)} {copy.xpUnit}</strong></li>)}</ol> : <p className="empty-state">{copy.noXp}</p>}</section>
  </main>;
}
