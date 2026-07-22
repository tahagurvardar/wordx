import { notFound } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";
import { BRAND } from "@/config/brand";

export default async function SignUpPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ returnTo?: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const copy = getDictionary(locale).account;
  return <main className="shell inner-page auth-page"><section className="auth-panel"><p className="eyebrow">{BRAND.productName}</p><h1>{copy.signUpTitle}</h1><p>{copy.signUpIntro}</p><AuthForm locale={locale} mode="sign-up" copy={copy} returnTo={(await searchParams).returnTo} /></section></main>;
}
