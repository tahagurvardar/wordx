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
  return toNextJsHandler(getAuth()).POST(request);
}
