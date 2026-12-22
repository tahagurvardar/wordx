import { GAME_CONFIG } from "@/config/game";
import type { DailyWordEntry } from "@/domain/repositories";
import type { SupportedLocale } from "@/domain/types";

const DAY_MS = 86_400_000;

export interface DailySelection {
  date: string;
  challengeNumber: number;
  cycleNumber: number;
  wordIds: readonly string[];
  contentVersion: string;
  rulesVersion: string;
}

export class DailySelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DailySelectionError";
  }
}

export function utcDateKey(date: Date): string {
  if (Number.isNaN(date.getTime())) throw new DailySelectionError("Invalid clock value.");
  return date.toISOString().slice(0, 10);
}

function utcDayNumber(dateKey: string): number {
  const milliseconds = Date.parse(`${dateKey}T00:00:00.000Z`);
  if (Number.isNaN(milliseconds)) throw new DailySelectionError("Invalid UTC date key.");
  return Math.floor(milliseconds / DAY_MS);
}

function hash32(input: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function seededRandom(seed: string): () => number {
  let state = hash32(seed) || 0x6d2b79f5;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function permutation(ids: readonly string[], seed: string): string[] {
  const result = [...ids];
  const random = seededRandom(seed);
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

export function selectDailyWords(
  entries: readonly DailyWordEntry[],
  locale: SupportedLocale,
  date: Date,
  config: { rounds: number; contentVersion: string; rulesVersion: string; challengeEpoch: string; numberingEpoch?: string } = GAME_CONFIG.daily,
): DailySelection {
  const ids = entries
    .filter((entry) => entry.active && entry.language === locale && entry.contentVersion === config.contentVersion)
    .map((entry) => entry.id)
    .sort((left, right) => left.localeCompare(right));
  if (!Number.isInteger(config.rounds) || config.rounds < 1 || ids.length < config.rounds || ids.length % config.rounds || new Set(ids).size !== ids.length) {
    throw new DailySelectionError(`Daily pool needs at least ${config.rounds} active ${locale} words.`);
  }

  const dateKey = utcDateKey(date);
  const dayIndex = utcDayNumber(dateKey) - utcDayNumber(config.challengeEpoch);
  if (dayIndex < 0) throw new DailySelectionError("Daily challenge date precedes the configured epoch.");

  const daysPerCycle = Math.floor(ids.length / config.rounds);
  const cycleNumber = Math.floor(dayIndex / daysPerCycle);
  const position = dayIndex % daysPerCycle;
  const ordered = permutation(
    ids,
    `${locale}:${config.contentVersion}:${config.rulesVersion}:cycle:${cycleNumber}`,
  );
  const offset = position * config.rounds;

  return {
    date: dateKey,
    challengeNumber: utcDayNumber(dateKey) - utcDayNumber(config.numberingEpoch ?? config.challengeEpoch) + 1,
    cycleNumber,
    wordIds: ordered.slice(offset, offset + config.rounds),
    contentVersion: config.contentVersion,
    rulesVersion: config.rulesVersion,
  };
}
