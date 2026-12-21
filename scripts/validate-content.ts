import { DAILY_V1_WORDS } from "../src/content/word-packs/daily-v1";

const totals = Object.fromEntries(
  (["tr", "en"] as const).map((locale) => [
    locale,
    DAILY_V1_WORDS.filter((entry) => entry.language === locale).length,
  ]),
);

console.log(`Daily content is valid: ${DAILY_V1_WORDS.length} entries (${totals.tr} tr, ${totals.en} en).`);

import { candidates } from "../src/content/arena-candidate";

for (const locale of ["en", "tr"] as const) {
  const { daily, practice } = candidates(locale);
  console.log(locale, "inactive drafts", daily.length, "Daily,", practice.length, "practice");
}
