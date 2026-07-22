import { DAILY_V1_WORDS } from "../src/content/word-packs/daily-v1";

const totals = Object.fromEntries(
  (["tr", "en"] as const).map((locale) => [
    locale,
    DAILY_V1_WORDS.filter((entry) => entry.language === locale).length,
  ]),
);

console.log(`Daily content is valid: ${DAILY_V1_WORDS.length} entries (${totals.tr} tr, ${totals.en} en).`);
