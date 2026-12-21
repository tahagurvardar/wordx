import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { isAuthorizedCronRequest } from "./cron-auth";
import { getServerEnvironment } from "./env";
import { errorCategory } from "./operations/errors";
import { logger } from "./operations/logger";
import { boundedText, RequestError } from "./request";

const limits = {
  maintenance: { defaultSize: 100, max: 500 },
  reconcile: { defaultSize: 10, max: 50 },
} as const;

type Job = keyof typeof limits;
interface Options { dryRun: boolean; batchSize: number; cursor?: string }

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

function cursorKey() {
  const secret = getServerEnvironment().cronSecret;
  if (!secret) throw new Error("Missing cron configuration");
  return "wordx:reconcile:v1:" + secret;
}

export function encodeCronCursor(userId: string) {
  return symmetricEncrypt({ key: cursorKey(), data: userId });
}

async function parseOptions(job: Job, request: Request): Promise<Options | null> {
  if (request.url.length > 2048) return null;
  // The HTTP adapter can supply a stream even for a bodyless POST.
  if (request.body) {
    try {
      await boundedText(request, 0);
    } catch (error) {
      if (error instanceof RequestError) return null;
      throw error;
    }
  }
  const params = new URL(request.url).searchParams;
  for (const name of params.keys()) {
    if (name !== "dryRun" && name !== "batchSize" && !(job === "reconcile" && name === "cursor")) return null;
    if (params.getAll(name).length !== 1) return null;
  }
  const dryRun = params.get("dryRun") ?? "true";
  if (dryRun !== "true" && dryRun !== "false") return null;
  if (dryRun === "false" && getServerEnvironment().classification === "local") return null;
  const size = params.get("batchSize");
  if (size !== null && !/^[1-9]\d{0,2}$/.test(size)) return null;
  const batchSize = size === null ? limits[job].defaultSize : Number(size);
  if (batchSize > limits[job].max) return null;
  const token = params.get("cursor");
  let cursor: string | undefined;
  if (token !== null) {
    if (!token || token.length > 1024) return null;
    try {
      cursor = await symmetricDecrypt({ key: cursorKey(), data: token });
    } catch {
      return null;
    }
    if (!cursor || cursor.length > 100) return null;
  }
  return { dryRun: dryRun === "true", batchSize, cursor };
}

export async function runCron(job: Job, request: Request, execute: (options: Options) => Promise<object>) {
  try {
    if (!isAuthorizedCronRequest(request)) return reply(401, { status: "unauthorized" });
    const options = await parseOptions(job, request);
    if (!options) return reply(400, { status: "invalid" });
    return reply(200, { status: "ok", ...await execute(options) });
  } catch (error) {
    logger.error({ event: "cron_failed", operation: job, errorCategory: errorCategory(error) });
    return reply(503, { status: "unavailable" });
  }
}
