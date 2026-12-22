import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { loadPracticePack } from "@/adapters/practice-pack";
import { PlayConflict, playRequest, project, startPlay, transition, type PlayState } from "@/application/play-service";
import { resolvePracticePack } from "@/content/pack-registry";
import { getServerEnvironment } from "@/server/env";
import { boundedJson, RequestError } from "@/server/request";
import { InMemoryRateLimiter } from "@/server/rate-limit";
import { logger } from "@/server/operations/logger";

// Guest continuations are replayable practice only. There is no account write or XP path.
// Keep the seed, word order and future clues out of browser-visible state.
type Practice = {
  id: string;
  revision: number;
  mode: "CLASSIC" | "QUICK_RUSH";
  contentVersion: "practice-v2";
  started: number;
  state: PlayState;
};
const localKey = randomBytes(32);
function key() {
  const secret = getServerEnvironment().sessionSecret;
  return secret ? createHmac("sha256", secret).update("wordx/guest-practice/v1").digest() : localKey;
}

function seal(game: Practice) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(game)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

function open(token: string): Practice {
  try {
    const bytes = Buffer.from(token, "base64url");
    const reader = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
    reader.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([reader.update(bytes.subarray(28)), reader.final()]).toString("utf8"));
  } catch {
    throw new PlayConflict();
  }
}

const input = z.strictObject({ command: playRequest, token: z.string().optional() });
const requests = new InMemoryRateLimiter();
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "cache-control": "no-store, private" } });

export async function POST(request: Request) {
  try {
    const preview = getServerEnvironment().contentPreview;
    const now = Date.now();
    if (resolvePracticePack(new Date(now), preview) !== "practice-v2") return reply({ error: "UNAVAILABLE" }, 404);
    if (!(await requests.consume("practice", 3000, 60)).allowed) return reply({ error: "RATE_LIMITED" }, 429);
    const { command, token } = input.parse(await boundedJson(request, 128 * 1024));
    const prior = token ? open(token) : null;
    const locale = command.type === "START" ? command.locale : prior?.state.locale;
    if (!locale || (command.type === "START") !== !prior) throw new PlayConflict();
    if (prior && !(await requests.consume(prior.id, 240, 60)).allowed) return reply({ error: "RATE_LIMITED" }, 429);
    const words = await loadPracticePack("practice-v2", locale, new Date(now), preview);
    if (!words.length) throw new PlayConflict();
    let game: Practice;
    if (command.type === "START") {
      if (!(await requests.consume("start", 120, 60)).allowed) return reply({ error: "RATE_LIMITED" }, 429);
      game = {
        id: randomUUID(), mode: command.mode, revision: 0, contentVersion: "practice-v2", started: now,
        state: startPlay(command, randomUUID(), now, words),
      };
    } else {
      if (!prior || prior.id !== command.id || prior.started + 86_400_000 <= now || prior.state.clockNowMs > now ||
          (command.type !== "RESUME" && command.revision !== prior.revision)) throw new PlayConflict();
      game = { ...prior, revision: prior.revision + 1, state: transition(prior.state, command, now, words) };
    }
    return reply({ ...project(game, game.state, now, words), token: game.state.phase === "completed" ? null : seal(game) });
  } catch (error) {
    if (error instanceof RequestError) return reply({ error: "INVALID_REQUEST" }, error.status);
    if (error instanceof z.ZodError) return reply({ error: "INVALID_ACTION" }, 400);
    if (error instanceof PlayConflict) return reply({ error: "SESSION_CONFLICT" }, 409);
    logger.error({ event: "practice_unavailable", route: "/api/practice", retryable: true });
    return reply({ error: "PRACTICE_UNAVAILABLE" }, 503);
  }
}
