"use client";

import Link from "next/link";
import { BRAND } from "@/config/brand";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";
import { authClient } from "@/lib/auth-client";

interface SiteHeaderProps {
  locale: SupportedLocale;
  dictionary: Dictionary;
  publicAccountsEnabled?: boolean;
}

function AccountNavigation({ locale, dictionary }: Pick<SiteHeaderProps, "locale" | "dictionary">) {
  const { data: session, isPending } = authClient.useSession();
  if (isPending) return null;
  return session ? (
    <>
      <Link href={`/${locale}/account`}>{dictionary.navigation.account}</Link>
      <button className="nav-button" type="button" onClick={() => void authClient.signOut({ fetchOptions: { onSuccess: () => { window.location.href = `/${locale}`; } } })}>
        {dictionary.navigation.signOut}
      </button>
    </>
  ) : (
    <>
      <Link href={`/${locale}/sign-in`}>{dictionary.navigation.signIn}</Link>
      <Link href={`/${locale}/sign-up`}>{dictionary.navigation.createAccount}</Link>
    </>
  );
}

export function SiteHeader({ locale, dictionary, publicAccountsEnabled = true }: SiteHeaderProps) {
  const alternateLocale = locale === "tr" ? "en" : "tr";

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="wordmark" href={`/${locale}`} aria-label={`${BRAND.productName} · ${dictionary.navigation.home}`}>
          <span aria-hidden="true" className="wordmark-mark">W</span>
          <span>{BRAND.productName}</span>
        </Link>
        <nav aria-label={dictionary.navigation.primary} className="main-nav">
          <Link href={`/${locale}/play`}>{dictionary.navigation.play}</Link>
          <Link href={`/${locale}/how-to-play`}>{dictionary.navigation.howToPlay}</Link>
          {publicAccountsEnabled && <AccountNavigation locale={locale} dictionary={dictionary} />}
          <Link className="language-link" href={`/${alternateLocale}`} hrefLang={alternateLocale}>
            <span aria-hidden="true">文</span>
            {dictionary.navigation.switchLanguage}
          </Link>
        </nav>
      </div>
    </header>
  );
}
