import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { GAME_CONFIG } from "@/config/game";
import { getServerEnvironment } from "@/server/env";

const scoreSchema = z.object({
  base: z.number().int().nonnegative(),
  revealPenalty: z.number().int().nonnegative(),
  incorrectGuessPenalty: z.number().int().nonnegative(),
  timeBonus: z.number().int().nonnegative(),
  comboBonus: z.number().int().nonnegative(),
  riskMultiplier: z.number(),
  total: z.number().int().nonnegative(),
});

const resultSchema = z.object({
  wordId: z.string().min(1),
  outcome: z.enum(["correct", "timed-out"]),
  responseMilliseconds: z.number().int().nonnegative(),
  incorrectGuesses: z.number().int().nonnegative(),
  revealUsed: z.boolean(),
  score: scoreSchema,
});

export const dailySessionSchema = z.object({
  schemaVersion: z.literal(1),
  quotaId: z.uuid().optional(),
  locale: z.enum(["tr", "en"]),
  mode: z.enum(["official", "practice"]),
  date: z.iso.date(),
  challengeNumber: z.number().int().positive(),
  rulesVersion: z.string().min(1),
  contentVersion: z.string().min(1),
  wordIds: z.array(z.string().min(1)).length(GAME_CONFIG.daily.rounds),
  currentIndex: z.number().int().min(0).max(GAME_CONFIG.daily.rounds - 1),
  phase: z.enum(["active", "resolved", "completed"]),
  roundStartedAt: z.number().int().nonnegative(),
  deadline: z.number().int().nonnegative(),
  revealedIndex: z.number().int().nonnegative().nullable(),
  revealConsumed: z.boolean(),
  currentIncorrectGuesses: z.number().int().nonnegative(),
  score: z.number().int().nonnegative(),
  combo: z.number().int().nonnegative(),
  bestCombo: z.number().int().nonnegative(),
  results: z.array(resultSchema).max(GAME_CONFIG.daily.rounds),
});

export type DailySession = z.infer<typeof dailySessionSchema>;

export function dailySessionSecret(): string {
  const environment = getServerEnvironment();
  const configured = environment.sessionSecret;
  if (configured) return configured;
  if (environment.classification === "production" || environment.classification === "staging") {
    throw new Error("WORDX_SESSION_SECRET is required in production.");
  }
  if (environment.classification === "test") return "wordx-isolated-daily-test-secret";
  return "wordx-local-development-only-secret";
}

function signature(encodedPayload: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(encodedPayload).digest();
}

export function signDailySession(session: DailySession, secret = dailySessionSecret()): string {
  const payload = dailySessionSchema.parse(session);
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${signature(encoded, secret).toString("base64url")}`;
}

export function verifyDailySession(token: string, secret = dailySessionSecret()): DailySession | null {
  try {
    const [encoded, supplied, extra] = token.split(".");
    if (!encoded || !supplied || extra !== undefined) return null;
    const expected = signature(encoded, secret);
    const actual = Buffer.from(supplied, "base64url");
    if (actual.toString("base64url") !== supplied || expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    return dailySessionSchema.parse(JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")));
  } catch {
    return null;
  }
}
