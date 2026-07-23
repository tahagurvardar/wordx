import { headers } from "next/headers";
import { getAuth } from "@/server/auth";
import { publicAccountsEnabled } from "@/server/public-accounts";

export async function getServerSession(requestHeaders?: Headers) {
  if (!publicAccountsEnabled()) return null;
  return getAuth().api.getSession({ headers: requestHeaders ?? await headers() });
}
