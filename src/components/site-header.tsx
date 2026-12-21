"use client";

import { useRef, useState } from "react";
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
      <Link href={`/${locale}/account`}>{dictionary.navigation.account}</Link>
      <button className="nav-button" type="button" disabled={pending} aria-busy={pending} onClick={signOut}>
        {pending ? dictionary.navigation.signingOut : dictionary.navigation.signOut}
      </button>
      {status === "failed" && <span role="alert">{dictionary.navigation.signOutError}</span>}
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
