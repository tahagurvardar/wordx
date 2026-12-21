import { getServerEnvironment } from "./env";

export class RequestError extends Error {
  constructor(readonly status: number) { super("Invalid request"); }
}

export async function boundedJson(request: Request, limit = 4096): Promise<unknown> {
  const origin = request.headers.get("origin");
  if ((origin && origin !== new URL(getServerEnvironment().publicUrl).origin) ||
      request.headers.get("sec-fetch-site") === "cross-site") throw new RequestError(403);
  if (!request.body && new URL(request.url).pathname === "/api/auth/sign-out") return {};
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new RequestError(415);
  const text = await boundedText(request, limit);
  try { return JSON.parse(text); }
  catch { throw new RequestError(400); }
}

export async function boundedText(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) throw new RequestError(413);
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        throw new RequestError(413);
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(400);
  } finally {
    reader.releaseLock();
  }
}
