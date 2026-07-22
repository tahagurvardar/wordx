import { headers } from "next/headers";
import { getAuth } from "@/server/auth";

export async function getServerSession(requestHeaders?: Headers) {
  return getAuth().api.getSession({ headers: requestHeaders ?? await headers() });
}
