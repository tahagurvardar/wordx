import { boundedJson, RequestError } from "@/server/request";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth";
import { accountsUnavailableResponse, publicAccountsEnabled } from "@/server/public-accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!publicAccountsEnabled()) return accountsUnavailableResponse();
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  if (!publicAccountsEnabled()) return accountsUnavailableResponse();
  try {
    const input = await boundedJson(request, 16_384);
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    headers.set("content-type", "application/json");
    return toNextJsHandler(getAuth()).POST(new Request(request.url, { method: "POST", headers, body: JSON.stringify(input) }));
  } catch (error) {
    if (error instanceof RequestError) return Response.json({ error: "INVALID_REQUEST" }, { status: error.status });
    throw error;
  }
}
