import { getCapturedEmailsForTests } from "@/server/email";
import { getServerEnvironment } from "@/server/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const environment = getServerEnvironment();
  if (!environment.publicAccountsEnabled || environment.classification !== "test" || process.env.NEXT_PUBLIC_WORDX_BROWSER_TEST !== "1") return new Response(null, { status: 404 });
  const recipient = new URL(request.url).searchParams.get("recipient");
  const messages = getCapturedEmailsForTests().filter((message) => !recipient || message.to === recipient).map((message) => ({
    purpose: message.purpose,
    to: message.to,
    subject: message.rendered.subject,
    actionUrl: message.rendered.text.match(/https?:\/\/\S+/)?.[0] ?? null,
  }));
  return Response.json({ messages }, { headers: { "cache-control": "no-store, private" } });
}
