import type { Difficulty, SupportedLocale, WordEntry } from "@/domain/types";

function hashSeed(seed: string): number {
  let hash = 2_166_136_261;
  for (const character of seed.normalize("NFC")) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

function createRandom(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4_294_967_296;
  };
}

export function removeDuplicateAnswers(entries: readonly WordEntry[]): WordEntry[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const key = `${entry.language}:${entry.answerNormalized}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function selectWordsFromSeed(
  entries: readonly WordEntry[],
  count: number,
  seed: string,
  usedWordIds: ReadonlySet<string> = new Set(),
): WordEntry[] {
  const random = createRandom(seed);
  const available = removeDuplicateAnswers(entries)
    .filter((entry) => entry.active && !usedWordIds.has(entry.id))
    .sort((left, right) => left.id.localeCompare(right.id));

  for (let index = available.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [available[index], available[target]] = [available[target], available[index]];
  }

  return available.slice(0, Math.max(0, Math.floor(count)));
}

const CLASSIC_DIFFICULTY_CURVE: readonly Difficulty[] = [
  "easy",
  "medium",
  "easy",
  "medium",
  "hard",
  "medium",
  "easy",
  "hard",
  "medium",
  "hard",
];

export function selectClassicWordsFromSeed(
  entries: readonly WordEntry[],
  locale: SupportedLocale,
  seed: string,
): WordEntry[] {
  const localized = removeDuplicateAnswers(entries).filter(
    (entry) => entry.active && entry.language === locale,
  );
  const byDifficulty = new Map<Difficulty, WordEntry[]>();

  for (const difficulty of ["easy", "medium", "hard"] as const) {
    byDifficulty.set(
      difficulty,
      selectWordsFromSeed(
        localized.filter((entry) => entry.difficulty === difficulty),
        localized.length,
        `${seed}:${locale}:${difficulty}`,
      ),
    );
  }

  const selected = CLASSIC_DIFFICULTY_CURVE.map((difficulty) =>
    byDifficulty.get(difficulty)?.shift(),
  ).filter((entry): entry is WordEntry => entry !== undefined);

  if (selected.length < CLASSIC_DIFFICULTY_CURVE.length) {
    const used = new Set(selected.map((entry) => entry.id));
    selected.push(
      ...selectWordsFromSeed(
        localized,
        CLASSIC_DIFFICULTY_CURVE.length - selected.length,
        `${seed}:${locale}:remainder`,
        used,
      ),
    );
  }

  return selected.slice(0, CLASSIC_DIFFICULTY_CURVE.length);
}

export function selectQuickRushWordsFromSeed(
  entries: readonly WordEntry[],
  locale: SupportedLocale,
  seed: string,
): WordEntry[] {
  const localized = entries.filter(
    (entry) => entry.active && entry.language === locale,
  );
  return selectWordsFromSeed(localized, localized.length, `${seed}:${locale}:quick-rush`);
}

export function selectDeterministicReveal(
  answerDisplay: string,
  revealedIndices: readonly number[],
  seed: string,
): number | null {
  const letters = Array.from(answerDisplay.normalize("NFC"));
  const revealed = new Set(revealedIndices);
  const hidden = letters
    .map((_, index) => index)
    .filter((index) => !revealed.has(index));

  if (hidden.length === 0) return null;
  const random = createRandom(`${seed}:${[...revealed].sort((a, b) => a - b).join(",")}`);
  return hidden[Math.floor(random() * hidden.length)] ?? null;
}
