import { NextResponse, type NextRequest } from "next/server";
import { buildContentSecurityPolicy } from "@/server/csp";
import { correlationIdFromHeaders } from "@/server/operations/correlation";

export function proxy(request: NextRequest) {
  const correlationId = correlationIdFromHeaders(request.headers);
  const nonce = btoa(crypto.randomUUID());
  const policy = buildContentSecurityPolicy(nonce, {
    development: process.env.NODE_ENV === "development",
    upgradeInsecure: ["production", "staging"].includes(process.env.WORDX_ENVIRONMENT ?? ""),
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", correlationId);
  // Next reads the nonce from the request policy and applies it to its own framework scripts.
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("x-request-id", correlationId);
  response.headers.set("content-security-policy", policy);
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
