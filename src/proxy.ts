import { NextResponse, type NextRequest } from "next/server";
import { correlationIdFromHeaders } from "@/server/operations/correlation";

export function proxy(request: NextRequest) {
  const correlationId = correlationIdFromHeaders(request.headers);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", correlationId);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("x-request-id", correlationId);
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
