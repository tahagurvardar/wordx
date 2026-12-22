import { type Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { ContentPackWordRepository } from "@/adapters/content-pack-word-repository";
import { PrismaDailyProgressRepository } from "@/adapters/prisma-daily-progress-repository";
import { GAME_CONFIG } from "@/config/game";
import { resolveDailyPack } from "@/content/pack-registry";
import { getServerEnvironment } from "@/server/env";
import { DailyService, DailyServiceError } from "@/server/daily/daily-service";
import { dailySessionSchema, type DailySession } from "@/server/daily/session-signing";
import type { SupportedLocale } from "@/domain/types";
import { utcDateKey } from "@/domain/daily-selection";

const locale = z.enum(["tr","en"]);
const cursor = { attempt: z.uuid().optional(), revision: z.number().int().nonnegative().optional() };
export const dailyCommand = z.discriminatedUnion("operation", [
  z.strictObject({ operation: z.literal("start"), locale, mode: z.enum(["official","practice"]) }),
  z.strictObject({ operation: z.literal("submit"), locale, guess: z.string().max(80), ...cursor }),
  z.strictObject({ operation: z.enum(["reveal","expire","advance"]), locale, ...cursor }),
]);
type Command = z.infer<typeof dailyCommand>;
const conflict = () => new DailyServiceError("SESSION_EXPIRED", "Refresh the current Daily attempt.");

export function applyDaily(service: DailyService, session: DailySession, command?: Command) {
  switch (command?.operation) {
    case "submit": return service.submit(session, command.guess);
    case "reveal": return service.reveal(session);
    case "advance": return service.advance(session);
    case "expire": return service.expire(session);
    default: return service.resume(session);
  }
}

export async function officialDaily(db: PrismaClient, userId: string, locale: SupportedLocale, command?: Command, now = new Date()) {
  const preview = getServerEnvironment().contentPreview;
  const service = new DailyService(new ContentPackWordRepository(preview), () => now, preview);
  const day = new Date(utcDateKey(now) + "T00:00:00Z");
  const contentVersion = resolveDailyPack(day, preview).version;
  const language = locale === "tr" ? "TR" : "EN";
  const repository = new PrismaDailyProgressRepository(db, userId);
  const identity = { userId, day, language } as const;
  const toJson = (session: DailySession) => JSON.parse(JSON.stringify(session)) as Prisma.InputJsonValue;
  return db.$transaction(async tx => {
    if (command?.operation === "start") {
      if (command.mode !== "official") throw conflict();
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    }
    const row = await tx.playSession.findUnique({ where: { userId_language_day: identity } });
    if (!row) {
      const completed = await tx.dailyAttempt.count({ where: { userId, language, date: day, source: "SERVER_PLAY" } });
      if (!command) return { state: null, officialComplete: completed > 0 };
      if (command.operation !== "start" || completed) throw conflict();
      const result = await service.start(locale, "official");
      const created = await tx.playSession.create({ data: {
        ...identity, mode: "DAILY_CHALLENGE", state: toJson(result.session), seed: result.session.date,
        rulesVersion: GAME_CONFIG.daily.rulesVersion, contentVersion,
        createdAt: now, expiresAt: new Date(day.getTime() + 86_400_000),
      } });
      return { state: result.state, attempt: created.id, revision: 0 };
    }
    if (row.expiresAt <= now || row.createdAt > now || row.rulesVersion !== GAME_CONFIG.daily.rulesVersion ||
        row.contentVersion !== contentVersion || row.mode !== "DAILY_CHALLENGE") throw conflict();
    if (command && (row.completedAt || (command.operation !== "start" &&
        (command.attempt !== row.id || command.revision !== row.revision)))) throw conflict();
    const stored = dailySessionSchema.parse(row.state);
    const result = await applyDaily(service, stored, command);
    let revision = row.revision;
    if (result.session !== stored) {
      const changed = await tx.playSession.updateMany({
        where: { ...identity, id: row.id, revision, completedAt: null },
        data: { state: toJson(result.session), revision: { increment: 1 }, completedAt: result.state.completion ? now : null },
      });
      if (changed.count !== 1) throw conflict();
      revision++;
      if (result.state.completion) await repository.insert(tx, result.state.completion, "SERVER_PLAY", "owned:" + row.rulesVersion + ":" + row.contentVersion);
    }
    return { state: result.state, attempt: row.id, revision, officialComplete: Boolean(result.state.completion) };
  });
}
