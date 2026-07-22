import { notFound, redirect } from "next/navigation";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";

export default async function VerifyEmailPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const token = (await searchParams).token;
  if (!token || token.length > 4096) {
    const copy = getDictionary(locale).account;
    return <main className="shell inner-page auth-page"><section className="auth-panel"><h1>{copy.invalidVerificationLink}</h1></section></main>;
  }
  const callbackURL = `/${locale}/account/verify-email?status=verified`;
  redirect(`/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent(callbackURL)}`);
}
