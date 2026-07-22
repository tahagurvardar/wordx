import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, isSupportedLocale } from "@/i18n/dictionaries";

export default async function AccountDeletedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const copy = getDictionary(locale).account;
  return <main className="shell inner-page"><header className="page-heading"><h1>{copy.accountDeleted}</h1><p>{copy.accountDeletedBody}</p><Link className="button button-primary" href={`/${locale}/play`}>{getDictionary(locale).navigation.play}</Link></header></main>;
}
