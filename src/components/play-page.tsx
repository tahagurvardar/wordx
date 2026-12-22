import { ClassicGame } from "@/components/classic-game";
import type { SupportedLocale } from "@/domain/types";
import type { Dictionary } from "@/i18n/dictionaries";

export function PlayPage({
  dictionary,
  locale,
  signedIn = false,
  expanded = false,
}: {
  dictionary: Dictionary;
  locale: SupportedLocale;
  signedIn?: boolean;
  expanded?: boolean;
}) {
  return <ClassicGame expanded={expanded} dictionary={dictionary} locale={locale} signedIn={signedIn} publicAccountsEnabled={false} />;
}
