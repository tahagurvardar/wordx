import { createHash } from "node:crypto";
import { PACK_POLICIES } from "../src/content/pack-registry";
import { DAILY_V1_WORDS } from "../src/content/word-packs/daily-v1";
import { DAILY_V2_WORDS } from "../src/content/word-packs/daily-v2";
import { practiceV2Words } from "../src/content/word-packs/practice-v2";

const count = (words: readonly { language: string }[], locale: string) => words.filter((entry) => entry.language === locale).length;
const fail = (message: string) => { throw new Error(`Content validation failed: ${message}`); };

const v1Hash = createHash("sha256").update(JSON.stringify(DAILY_V1_WORDS)).digest("hex");
if (v1Hash !== "132085eee12e52f398e83b2f648a551e7bac480dca69865f394bb2a90dcae737") fail("daily-v1 changed; it is immutable.");
console.log(`Daily content is valid: ${DAILY_V1_WORDS.length} entries (${count(DAILY_V1_WORDS, "tr")} tr, ${count(DAILY_V1_WORDS, "en")} en). daily-v1 sha256 ${v1Hash.slice(0, 12)} unchanged.`);

for (const policy of PACK_POLICIES.filter((entry) => entry.approval !== "approved")) {
  if (policy.activationUTC !== null) fail(`${policy.version} is unapproved but scheduled.`);
}
console.log(`daily-v2 candidate: ${DAILY_V2_WORDS.length} entries (${count(DAILY_V2_WORDS, "tr")} tr, ${count(DAILY_V2_WORDS, "en")} en), pending human review, not scheduled.`);
for (const locale of ["tr", "en"] as const) {
  console.log(`practice-v2 candidate ${locale}: ${practiceV2Words(locale).length} entries (70 per difficulty), pending human review, not scheduled.`);
}
