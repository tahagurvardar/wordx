import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";

export default async function VerificationResultPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string; error?: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const copy = getDictionary(locale).account;
  const query = await searchParams;
  const message = query.status === "verified" ? copy.emailVerified : query.error === "TOKEN_EXPIRED" ? copy.verificationLinkExpired : copy.invalidVerificationLink;
  return <main className="shell inner-page auth-page"><section className="auth-panel"><h1>{message}</h1><Link className="button button-primary" href={`/${locale}/account`}>{copy.overviewNav}</Link></section></main>;
}
