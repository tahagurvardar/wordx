import type { SupportedLocale } from "@/domain/types";

export type EmailPurpose = "verification" | "password-reset" | "password-changed";
export interface RenderedEmail { subject: string; html: string; text: string; }

const copy = {
  en: {
    verification: { subject: "Verify your WordX email", heading: "Verify your email", body: "Confirm this email address for your WordX account.", action: "Verify email", expiry: "This link expires in 60 minutes." },
    "password-reset": { subject: "Reset your WordX password", heading: "Reset your password", body: "A password reset was requested for your WordX account.", action: "Reset password", expiry: "This link expires in 60 minutes. If you did not request it, you can ignore this email." },
    "password-changed": { subject: "Your WordX password changed", heading: "Password changed", body: "The password for your WordX account was changed. All existing sessions were revoked.", action: "Sign in again", expiry: "If this was not you, rotate your credentials and review your account security." },
  },
  tr: {
    verification: { subject: "WordX e-posta adresini doğrula", heading: "E-posta adresini doğrula", body: "Bu e-posta adresini WordX hesabın için onayla.", action: "E-postayı doğrula", expiry: "Bu bağlantı 60 dakika içinde geçerliliğini yitirir." },
    "password-reset": { subject: "WordX parolanı sıfırla", heading: "Parolanı sıfırla", body: "WordX hesabın için parola sıfırlama isteği alındı.", action: "Parolayı sıfırla", expiry: "Bu bağlantı 60 dakika içinde geçerliliğini yitirir. İsteği sen yapmadıysan bu e-postayı yok sayabilirsin." },
    "password-changed": { subject: "WordX parolan değiştirildi", heading: "Parola değiştirildi", body: "WordX hesabının parolası değiştirildi. Mevcut tüm oturumlar kapatıldı.", action: "Yeniden giriş yap", expiry: "Bu işlemi sen yapmadıysan bilgilerini değiştir ve hesap güvenliğini kontrol et." },
  },
} as const;

export function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]!);
}

export function validateActionUrl(value: string, publicUrl: string): URL {
  const action = new URL(value);
  const expected = new URL(publicUrl);
  if (action.origin !== expected.origin || !["https:", "http:"].includes(action.protocol)) throw new Error("Unsafe email action URL.");
  if (expected.hostname !== "localhost" && expected.hostname !== "127.0.0.1" && action.protocol !== "https:") throw new Error("Email action URL must use HTTPS.");
  return action;
}

export function renderEmail(purpose: EmailPurpose, locale: SupportedLocale, actionUrl: string, publicUrl: string): RenderedEmail {
  const action = validateActionUrl(actionUrl, publicUrl).toString();
  const content = copy[locale][purpose];
  const escapedAction = escapeHtml(action);
  const html = `<!doctype html><html lang="${locale}"><body style="font-family:Arial,sans-serif;color:#191919;line-height:1.6"><main style="max-width:560px;margin:auto;padding:32px"><p style="font-weight:800">WordX</p><h1>${escapeHtml(content.heading)}</h1><p>${escapeHtml(content.body)}</p><p><a href="${escapedAction}" style="display:inline-block;padding:12px 18px;background:#d8ff3e;color:#111;text-decoration:none;font-weight:800;border-radius:8px">${escapeHtml(content.action)}</a></p><p>${escapeHtml(content.expiry)}</p><p style="overflow-wrap:anywhere">${escapedAction}</p></main></body></html>`;
  const text = `WordX\n\n${content.heading}\n\n${content.body}\n\n${content.action}: ${action}\n\n${content.expiry}`;
  return { subject: content.subject, html, text };
}
