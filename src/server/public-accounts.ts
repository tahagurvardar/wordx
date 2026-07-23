import { getServerEnvironment } from "@/server/env";

export function publicAccountsEnabled(): boolean {
  return getServerEnvironment().publicAccountsEnabled;
}

export function accountsUnavailableResponse(): Response {
  return Response.json(
    { error: "ACCOUNTS_UNAVAILABLE" },
    { status: 503, headers: { "cache-control": "no-store, private" } },
  );
}
