import { describe, expect, it } from "vitest";
import { safeReturnPath, signUpInputSchema } from "@/domain/account";

describe("Account input boundaries", () => {
  it("accepts only same-locale relative return paths", () => {
    expect(safeReturnPath("/en/account/history?page=2", "en")).toBe("/en/account/history?page=2");
    expect(safeReturnPath("https://evil.example/en/account", "en")).toBe("/en/account");
    expect(safeReturnPath("//evil.example/en/account", "en")).toBe("/en/account");
    expect(safeReturnPath("/tr/account", "en")).toBe("/en/account");
  });

  it("enforces the password policy and rejects privilege fields", () => {
    expect(signUpInputSchema.safeParse({ email: "PLAYER@EXAMPLE.TEST", password: "SecureWordX1", confirmPassword: "SecureWordX1" }).success).toBe(true);
    expect(signUpInputSchema.safeParse({ email: "player@example.test", password: "short", confirmPassword: "short" }).success).toBe(false);
    expect(signUpInputSchema.safeParse({ email: "player@example.test", password: "SecureWordX1", confirmPassword: "SecureWordX1", role: "ADMIN" }).success).toBe(false);
  });
});
