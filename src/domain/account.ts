import { z } from "zod";
import type { SupportedLocale } from "@/domain/types";

export const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
export const passwordSchema = z.string().min(12).max(128).regex(/[a-z]/, "lowercase").regex(/[A-Z]/, "uppercase").regex(/[0-9]/, "number");

export const signInInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  returnTo: z.string().max(300).optional(),
}).strict();

export const signUpInputSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
  returnTo: z.string().max(300).optional(),
}).strict().superRefine((value, context) => {
  if (value.password !== value.confirmPassword) {
    context.addIssue({ code: "custom", path: ["confirmPassword"], message: "password-mismatch" });
  }
});

export function safeReturnPath(value: string | null | undefined, locale: SupportedLocale): string {
  const fallback = `/${locale}/account`;
  if (!value || !value.startsWith(`/${locale}/`) || value.startsWith("//") || value.includes("\\")) return fallback;
  try {
    const parsed = new URL(value, "https://wordx.invalid");
    return parsed.origin === "https://wordx.invalid" ? `${parsed.pathname}${parsed.search}${parsed.hash}` : fallback;
  } catch {
    return fallback;
  }
}
