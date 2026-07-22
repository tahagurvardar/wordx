import type { WordEntry } from "@/domain/types";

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
