import { notFound } from "next/navigation";
import { ForgotPasswordForm } from "@/components/password-recovery";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { BRAND } from "@/config/brand";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { publicAccountsEnabled } from "@/server/public-accounts";

export default async function ForgotPasswordPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  return <main className="shell inner-page auth-page"><section className="auth-panel"><p className="eyebrow">{BRAND.productName}</p><h1>{copy.forgotPassword}</h1><p>{copy.forgotPasswordIntro}</p><ForgotPasswordForm locale={locale} copy={copy} /></section></main>;
}
