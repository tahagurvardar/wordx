import { betterAuth } from "better-auth/minimal";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { getPrisma } from "@/server/database";
import { getServerEnvironment } from "@/server/env";
import { getTransactionalEmailService } from "@/server/email";
import { scheduleEmail } from "@/server/email/schedule";
import { metrics } from "@/server/operations/metrics";

function authSecret(): string {
  const environment = getServerEnvironment();
  if (environment.betterAuthSecret) return environment.betterAuthSecret;
  if (environment.classification === "production" || environment.classification === "staging") throw new Error("BETTER_AUTH_SECRET is required in production.");
  return "wordx-local-auth-secret-at-least-thirty-two-characters";
}

function localeFor(user: unknown): "tr" | "en" {
  return typeof user === "object" && user !== null && "preferredLocale" in user && user.preferredLocale === "TR" ? "tr" : "en";
}

function actionUrl(path: string, token?: string) {
  const url = new URL(path, getServerEnvironment().publicUrl);
  if (token) url.searchParams.set("token", token);
  return url.toString();
}

function createWordXAuth() {
  const environment = getServerEnvironment();
  const secureCookies = (environment.classification === "production" || environment.classification === "staging") && !environment.allowInsecureTestCookies;
  const browserTest = environment.classification === "test" && process.env.NEXT_PUBLIC_WORDX_BROWSER_TEST === "1";
  return betterAuth({
      appName: "WordX",
      baseURL: environment.betterAuthUrl,
      secret: authSecret(),
      trustedOrigins: [environment.publicUrl],
      database: prismaAdapter(getPrisma(), { provider: "postgresql" }),
      emailVerification: {
        sendOnSignUp: true,
        expiresIn: 3_600,
        autoSignInAfterVerification: false,
        async sendVerificationEmail({ user, token }) {
          const locale = localeFor(user);
          metrics().increment("verification_email_requested", { locale });
          scheduleEmail("verification", () => getTransactionalEmailService().sendEmailVerification({
            to: user.email, userId: user.id, locale, actionUrl: actionUrl(`/${locale}/verify-email`, token),
          }));
        },
      },
      emailAndPassword: {
        enabled: true,
        minPasswordLength: 12,
        maxPasswordLength: 128,
        autoSignIn: !environment.requireEmailVerification,
        requireEmailVerification: environment.requireEmailVerification,
        resetPasswordTokenExpiresIn: 3_600,
        revokeSessionsOnPasswordReset: true,
        async sendResetPassword({ user, url }) {
          const locale = localeFor(user);
          metrics().increment("password_reset_email_requested", { locale });
          scheduleEmail("password-reset", () => getTransactionalEmailService().sendPasswordReset({
            to: user.email, userId: user.id, locale, actionUrl: url,
          }));
        },
        async onPasswordReset({ user }) {
          const locale = localeFor(user);
          scheduleEmail("password-changed", () => getTransactionalEmailService().sendPasswordChangedNotice({
            to: user.email, userId: user.id, locale, actionUrl: actionUrl(`/${locale}/sign-in`),
          }));
        },
      },
      user: {
        additionalFields: {
          role: { type: "string", required: true, defaultValue: "USER", input: false },
          preferredLocale: { type: ["TR", "EN"] as const, required: false, input: true },
        },
      },
      rateLimit: {
        enabled: true,
        storage: "database",
        window: 60,
        max: browserTest ? 1_000 : 60,
        customRules: {
          "/sign-in/email": { window: 60, max: browserTest ? 100 : 5 },
          "/sign-up/email": { window: 60, max: browserTest ? 100 : 5 },
          "/send-verification-email": { window: 300, max: browserTest ? 100 : 3 },
          "/request-password-reset": { window: 300, max: browserTest ? 100 : 3 },
          "/reset-password": { window: 300, max: browserTest ? 100 : 5 },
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
