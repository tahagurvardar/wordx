import { notFound } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { BRAND } from "@/config/brand";
import { publicAccountsEnabled } from "@/server/public-accounts";

export default async function SignInPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ returnTo?: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  return <main className="shell inner-page auth-page"><section className="auth-panel"><p className="eyebrow">{BRAND.productName}</p><h1>{copy.signInTitle}</h1><p>{copy.signInIntro}</p><AuthForm locale={locale} mode="sign-in" copy={copy} returnTo={(await searchParams).returnTo} /></section></main>;
}
