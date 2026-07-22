import { timingSafeEqual } from "node:crypto";
import { getServerEnvironment } from "@/server/env";

export function isAuthorizedCronRequest(request: Request): boolean {
  const configured = getServerEnvironment().cronSecret;
  const authorization = request.headers.get("authorization");
  if (!configured || !authorization?.startsWith("Bearer ")) return false;
  const supplied = authorization.slice(7);
  const left = Buffer.from(configured);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}
