"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND } from "@/config/brand";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";
import { getArenaCopy } from "@/i18n/arena";
import { authClient } from "@/lib/auth-client";
import { Icon, type IconName } from "./ui/icons";
import { Wordmark } from "./ui/wordmark";

interface SiteHeaderProps {
  locale: SupportedLocale;
  dictionary: Dictionary;
  publicAccountsEnabled?: boolean;
}

function AccountNavigation({ locale, dictionary }: Pick<SiteHeaderProps, "locale" | "dictionary">) {
  const { data: session, isPending } = authClient.useSession();
  const lock = useRef(false);
  const [status, setStatus] = useState<"idle" | "pending" | "failed">("idle");
  const pending = status === "pending";
  async function signOut() {
    if (lock.current) return;
    lock.current = true;
    setStatus("pending");
    try {
      const response = await authClient.signOut();
      if (response.error || !response.data?.success) throw new Error("Sign-out failed");
      window.location.replace(`/${locale}`);
    } catch {
      lock.current = false;
      setStatus("failed");
    }
  }
  if (isPending && !pending) return null;
  return session || pending ? (
    <>
      <Link className="nav-account" href={`/${locale}/account`}><Icon name="user" size={16} />{dictionary.navigation.account}</Link>
      <button className="nav-button" type="button" disabled={pending} aria-busy={pending} onClick={signOut}>
        {pending ? dictionary.navigation.signingOut : dictionary.navigation.signOut}
      </button>
      {status === "failed" && <span className="nav-alert" role="alert">{dictionary.navigation.signOutError}</span>}
    </>
  ) : (
    <>
      <Link href={`/${locale}/sign-in`}>{dictionary.navigation.signIn}</Link>
      <Link className="nav-cta" href={`/${locale}/sign-up`}>{dictionary.navigation.createAccount}</Link>
    </>
  );
}

export function SiteHeader({ locale, dictionary, publicAccountsEnabled = true }: SiteHeaderProps) {
  const alternateLocale = locale === "tr" ? "en" : "tr";
  const copy = getArenaCopy(locale);
  const pathname = usePathname() ?? "";
  // Keep the visitor on the same page when switching language.
  const alternatePath = pathname.startsWith(`/${locale}`) ? `/${alternateLocale}${pathname.slice(3)}` : `/${alternateLocale}`;
  const links: [string, string, IconName][] = [
    [`/${locale}/play`, dictionary.navigation.play, "play"],
    [`/${locale}/progress`, copy.nav.progress, "chart"],
    [`/${locale}/how-to-play`, dictionary.navigation.howToPlay, "book"],
    [`/${locale}/settings`, copy.nav.settings, "gear"],
  ];

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="wordmark" href={`/${locale}`} aria-label={`${BRAND.productName} · ${dictionary.navigation.home}`}>
          <Wordmark />
        </Link>
        {!publicAccountsEnabled && (
          <span className="guest-chip" title={copy.nav.guestHint}>
            <Icon name="user" size={14} />{copy.nav.guest}<span className="sr-only">. {copy.nav.guestHint}</span>
          </span>
        )}
        <nav aria-label={dictionary.navigation.primary} className="main-nav">
          <div className="nav-links">
            {links.map(([href, label, icon]) => (
              <Link key={href} href={href} aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}>
                <Icon name={icon} size={16} />{label}
              </Link>
            ))}
          </div>
          <div className="nav-utilities">
            {publicAccountsEnabled && <AccountNavigation locale={locale} dictionary={dictionary} />}
            <Link className="language-link" href={alternatePath} hrefLang={alternateLocale} lang={alternateLocale}>
              <Icon name="globe" size={16} />
              {dictionary.navigation.switchLanguage}
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
