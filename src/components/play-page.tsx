import { ClassicGame } from "@/components/classic-game";
import type { SupportedLocale } from "@/domain/types";
import type { Dictionary } from "@/i18n/dictionaries";

export function PlayPage({
  dictionary,
  locale,
  publicAccountsEnabled = true,
}: {
  dictionary: Dictionary;
  locale: SupportedLocale;
  publicAccountsEnabled?: boolean;
}) {
  return <ClassicGame dictionary={dictionary} locale={locale} publicAccountsEnabled={publicAccountsEnabled} />;
}
