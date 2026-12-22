import { describe, expect, it, vi } from "vitest";
import type { ServerEnvironment } from "@/server/env";
import { DevelopmentCaptureEmailService, InMemoryTransactionalEmailService, ResendTransactionalEmailService } from "./adapters";
import { renderEmail, validateActionUrl } from "./templates";

const environment: ServerEnvironment = { classification: "test", nodeEnv: "test", publicAccountsEnabled: true, requireEmailVerification: false, betterAuthUrl: "http://127.0.0.1:3000", publicUrl: "http://127.0.0.1:3000", emailAdapter: "capture", allowInsecureTestCookies: true, contentPreview: null };

describe("transactional email", () => {
  it.each([["en", "Verify your email"], ["tr", "E-posta adresini doğrula"]] as const)("renders %s verification HTML and plaintext", (locale, heading) => {
    const message = renderEmail("verification", locale, `http://127.0.0.1:3000/${locale}/verify-email?token=a&next=b`, environment.publicUrl);
    expect(message.html).toContain(heading);
    expect(message.html).toContain("&amp;");
    expect(message.text).toContain("http://127.0.0.1:3000/");
    expect(message.html).not.toContain("tracking");
  });

  it.each([["en", "Reset your password"], ["tr", "Parolanı sıfırla"]] as const)("renders %s reset email", (locale, heading) => {
    const message = renderEmail("password-reset", locale, `http://127.0.0.1:3000/${locale}/reset-password?token=test`, environment.publicUrl);
    expect(message.html).toContain(heading);
    expect(message.text).toContain(heading);
  });

  it("rejects a malicious callback origin", () => {
    expect(() => validateActionUrl("https://attacker.example/reset?token=x", environment.publicUrl)).toThrow("Unsafe");
  });

  it("captures messages without a network request", async () => {
    const service = new InMemoryTransactionalEmailService(environment);
    await service.sendPasswordReset({ to: "person@example.invalid", locale: "en", actionUrl: "http://127.0.0.1:3000/en/reset-password?token=secret" });
    expect(service.messages).toHaveLength(1);
    expect(service.messages[0]?.purpose).toBe("password-reset");
  });

  it("does not print a captured action token", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const service = new DevelopmentCaptureEmailService(environment);
    await service.sendEmailVerification({ to: "person@example.invalid", locale: "en", actionUrl: "http://127.0.0.1:3000/en/verify-email?token=never-log-this" });
    expect(log.mock.calls.flat().join(" ")).not.toContain("never-log-this");
    log.mockRestore();
  });

  it("sanitizes provider failures", async () => {
    const resend = { emails: { send: vi.fn().mockRejectedValue(new Error("raw provider credential detail")) } };
    const service = new ResendTransactionalEmailService({ ...environment, emailAdapter: "resend", resendApiKey: "test", emailFrom: "test@example.invalid", resendWebhookSecret: "test" }, resend as never);
    await expect(service.sendEmailVerification({ to: "person@example.invalid", locale: "en", actionUrl: "http://127.0.0.1:3000/en/verify-email?token=x" })).rejects.toMatchObject({ category: "EMAIL_PROVIDER_UNAVAILABLE", message: "Transactional email is temporarily unavailable." });
  });
});
