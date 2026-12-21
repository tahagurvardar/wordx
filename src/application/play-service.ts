import { randomUUID } from "node:crypto";
import { type PlaySession, type Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { developmentWords as words } from "@/content/fixtures";
import { createIdleClassicState, transitionClassic, type ClassicSessionState } from "@/domain/classic";
import { createIdleQuickRushState, transitionQuickRush, type QuickRushState } from "@/domain/quick-rush";
import { validateAnswer } from "@/domain/normalization";
import { persistClassic, persistQuickRush } from "./game-result-service";

const target = { id: z.uuid(), revision: z.number().int().nonnegative() };
export const playRequest = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("START"), mode: z.enum(["CLASSIC", "QUICK_RUSH"]), locale: z.enum(["en","tr"]) }),
  z.strictObject({ type: z.literal("RESUME"), id: z.uuid() }),
  z.strictObject({ type: z.literal("SUBMIT_GUESS"), ...target, guess: z.string().min(1).max(80) }),
  z.strictObject({ type: z.literal("REVEAL"), ...target }),
  z.strictObject({ type: z.literal("ACTIVATE_RISK"), ...target }),
  z.strictObject({ type: z.literal("FREEZE"), ...target }),
  z.strictObject({ type: z.literal("SKIP"), ...target }),
  z.strictObject({ type: z.literal("ADVANCE"), ...target }),
]);

type Command = z.infer<typeof playRequest>;
type State = ClassicSessionState | QuickRushState;
const contentVersion = "fixtures-v1";
const versions = { CLASSIC: "classic-r1", QUICK_RUSH: "quick-rush-r1" };
const data = (state: State) => JSON.parse(JSON.stringify(state)) as Prisma.InputJsonValue;
export class PlayConflict extends Error {}

function project(row: PlaySession, state: State, nowMs: number) {
  const classic = "rounds" in state;
  const index = classic ? state.currentRoundIndex : state.currentWordIndex;
  const round = classic ? state.currentRound : null;
  const word = words.find(entry => entry.id === state.wordIds[index])!;
  const letters = Array.from(word.answerDisplay);
  const results = classic ? state.rounds : state.results;
  return {
    id: row.id, revision: row.revision, mode: row.mode, locale: state.locale, nowMs,
    phase: state.phase, number: index + 1, count: state.wordIds.length, score: state.score,
    deadline: classic ? round?.deadlineMs ?? null : state.deadlineMs,
    transitionUntil: classic ? null : state.transitionUntilMs,
    frozenUntil: round?.frozenUntilMs ?? null,
    canFreeze: classic && !state.freezeUsed && state.phase === "active",
    risk: round?.riskActivated ?? false, feedback: state.feedback,
    word: state.phase === "active" ? {
      clue: word.clue, category: word.category, difficulty: word.difficulty, length: letters.length,
      mask: letters.map((letter,i) => round?.revealedIndices.includes(i) ? letter : null),
    } : null,
    results: results.map(result => ({
      answer: words.find(entry => entry.id === result.wordId)!.answerDisplay,
      outcome: result.outcome, score: result.score, responseMs: result.responseMs,
    })),
  };
}
export type PlayView = ReturnType<typeof project>;

function transition(state: State, command: Exclude<Command, { type: "START" }>, nowMs: number): State {
  const tick = { type: "TICK" as const, nowMs };
  const current = "rounds" in state ? transitionClassic(state, tick, words) : transitionQuickRush(state, tick, words);
  if (current.phase !== state.phase || command.type === "RESUME") return current;
  if (command.type === "SUBMIT_GUESS" && !validateAnswer(command.guess, state.locale).valid) throw new PlayConflict();
  if ("rounds" in current) {
    if (command.type === "SKIP") throw new PlayConflict();
    const next = transitionClassic(current, { ...command, nowMs }, words);
    if (next === current) throw new PlayConflict();
    return next.phase === "intermission" ? transitionClassic(next, { type: "BEGIN_ROUND", nowMs }, words) : next;
  }
  if (current.phase !== "active" || (command.type !== "SKIP" && command.type !== "SUBMIT_GUESS")) throw new PlayConflict();
  return transitionQuickRush(current, { ...command, nowMs }, words);
}

export class PlayService {
  constructor(private readonly db: PrismaClient, private readonly clock = Date.now) {}

  async execute(userId: string, input: unknown): Promise<PlayView> {
    const command = playRequest.parse(input);
    return this.db.$transaction(async tx => {
      if (command.type === "START") {
        const { mode, locale } = command;
        // Serialize competing starts for this owner, including simultaneous tabs.
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const nowMs = this.clock();
        const language = locale === "tr" ? "TR" : "EN";
        const open = await tx.playSession.findFirst({ where: {
          userId, language, mode, rulesVersion: versions[mode], contentVersion,
          completedAt: null, expiresAt: { gt: new Date(nowMs) },
        } });
        if (open) return this.apply(tx, open, { type: "RESUME", id: open.id });
        const seed = randomUUID();
        const start = { type: "START" as const, locale, seed, nowMs };
        const state = mode === "CLASSIC"
          ? transitionClassic(createIdleClassicState(locale), start, words)
          : transitionQuickRush(createIdleQuickRushState(locale), start, words);
        const row = await tx.playSession.create({ data: {
          userId, language, mode, seed, rulesVersion: versions[mode], contentVersion,
          createdAt: new Date(nowMs), expiresAt: new Date(nowMs + 86_400_000), state: data(state),
        } });
        return project(row, state, nowMs);
      }
      const row = await tx.playSession.findFirst({ where: { id: command.id, userId } });
      if (!row) throw new PlayConflict();
      return this.apply(tx, row, command);
    });
  }

  private async apply(tx: Prisma.TransactionClient, row: PlaySession, command: Exclude<Command, { type: "START" }>) {
    const nowMs = this.clock();
    if (row.mode === "DAILY_CHALLENGE" || row.contentVersion !== contentVersion ||
        row.rulesVersion !== versions[row.mode] || row.expiresAt.getTime() <= nowMs ||
        (command.type !== "RESUME" && (row.completedAt || command.revision !== row.revision))) throw new PlayConflict();
    const state = row.state as unknown as State;
    if (state.seed !== row.seed || state.clockNowMs > nowMs) throw new PlayConflict();
    const next = transition(state, command, nowMs);
    if (command.type === "RESUME" && state.phase === next.phase) return project(row, next, nowMs);
    const complete = next.phase === "completed";
    const write = await tx.playSession.updateMany({
      where: { id: row.id, userId: row.userId, revision: row.revision, completedAt: null },
      data: { revision: { increment: 1 }, state: data(next), completedAt: complete ? new Date(nowMs) : null },
    });
    if (write.count !== 1) throw new PlayConflict();
    if (complete) {
      // Separate key namespace prevents a legacy snapshot from reserving this id.
      const key = "server:" + row.id;
      if ("rounds" in next) await persistClassic(tx, row.userId, key, next, true);
      else await persistQuickRush(tx, row.userId, key, next, true);
    }
    return project({ ...row, revision: row.revision + 1 }, next, nowMs);
  }
}
