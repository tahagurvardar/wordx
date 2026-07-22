import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";

export function AccountNav({ locale, copy }: { locale: SupportedLocale; copy: Dictionary["account"] }) {
  const links = [
    ["", copy.overviewNav], ["/history", copy.history], ["/progress", copy.progress], ["/security", copy.security], ["/privacy", copy.privacy],
  ] as const;
  return <nav className="account-nav" aria-label={copy.overviewTitle}>{links.map(([path, label]) => <Link key={path} href={`/${locale}/account${path}`}>{label}</Link>)}</nav>;
}
