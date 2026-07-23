import Link from "next/link";
import { BRAND } from "@/config/brand";
import type { SupportedLocale } from "@/domain/types";
import { getDictionary } from "@/i18n/dictionaries";

export function AccountsUnavailable({ locale }: { locale: SupportedLocale }) {
  const dictionary = getDictionary(locale);
  return (
    <main className="shell inner-page auth-page">
      <section className="auth-panel">
        <p className="eyebrow">{BRAND.productName}</p>
        <h1>{dictionary.account.unavailable}</h1>
        <p>{dictionary.account.publicAccountsUnavailable}</p>
        <Link className="button button-primary" href={`/${locale}/play`}>
          {dictionary.navigation.play}
        </Link>
      </section>
    </main>
  );
}
