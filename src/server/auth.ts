import { betterAuth } from "better-auth/minimal";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { getPrisma } from "@/server/database";

function authSecret(): string {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  if (process.env.NODE_ENV === "production") throw new Error("BETTER_AUTH_SECRET is required in production.");
  return "wordx-local-auth-secret-at-least-thirty-two-characters";
}

function createWordXAuth() {
  const secureCookies = process.env.NODE_ENV === "production" && process.env.WORDX_ALLOW_INSECURE_TEST_COOKIES !== "1";
  const browserTest = process.env.NEXT_PUBLIC_WORDX_BROWSER_TEST === "1";
  return betterAuth({
      appName: "WordX",
      baseURL: process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3000",
      secret: authSecret(),
      database: prismaAdapter(getPrisma(), { provider: "postgresql" }),
      emailAndPassword: {
        enabled: true,
        minPasswordLength: 12,
        maxPasswordLength: 128,
        autoSignIn: true,
      },
      user: {
        additionalFields: {
          role: { type: "string", required: true, defaultValue: "USER", input: false },
          preferredLocale: { type: "string", required: false, input: false },
        },
      },
      rateLimit: {
        enabled: true,
        storage: "database",
        window: 60,
        max: 60,
        customRules: {
          "/sign-in/email": { window: 60, max: browserTest ? 100 : 5 },
          "/sign-up/email": { window: 60, max: browserTest ? 100 : 5 },
        },
      },
      advanced: {
        cookiePrefix: "wordx",
        useSecureCookies: secureCookies,
        defaultCookieAttributes: {
          httpOnly: true,
          sameSite: "lax",
          secure: secureCookies,
          path: "/",
        },
      },
  });
}

type WordXAuth = ReturnType<typeof createWordXAuth>;
let authInstance: WordXAuth | null = null;

export function getAuth(): WordXAuth {
  authInstance ??= createWordXAuth();
  return authInstance;
}
