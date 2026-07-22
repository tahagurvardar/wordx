import { ClassicGame } from "@/components/classic-game";
import type { SupportedLocale } from "@/domain/types";
import type { Dictionary } from "@/i18n/dictionaries";

export function PlayPage({
  dictionary,
  locale,
}: {
  dictionary: Dictionary;
  locale: SupportedLocale;
}) {
  return <ClassicGame dictionary={dictionary} locale={locale} />;
}
