import { notFound } from "next/navigation";
import { ResetPasswordForm } from "@/components/password-recovery";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { BRAND } from "@/config/brand";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { publicAccountsEnabled } from "@/server/public-accounts";

export default async function ResetPasswordPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string; error?: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  if (!publicAccountsEnabled()) return <AccountsUnavailable locale={locale} />;
  const copy = getDictionary(locale).account;
  const query = await searchParams;
  const token = query.token && query.token.length <= 4096 ? query.token : undefined;
  return <main className="shell inner-page auth-page"><section className="auth-panel"><p className="eyebrow">{BRAND.productName}</p><h1>{copy.resetPassword}</h1><p>{copy.resetPasswordIntro}</p><ResetPasswordForm locale={locale} copy={copy} token={token} initialError={query.error} /></section></main>;
}
