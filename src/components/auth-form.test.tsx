import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/components/auth-form";
import { getDictionary } from "@/i18n/dictionaries";

afterEach(() => vi.unstubAllGlobals());

async function submitRegistration(locale: "en" | "tr", session: Response) {
  const user = userEvent.setup();
  const requests: string[] = [];
  const email = "player@example.test";
  vi.stubGlobal("fetch", async (url: string) => {
    requests.push(url);
    if (url === "/api/auth/sign-up/email") {
      return Response.json({ token: null, user: { id: "new-user", email, emailVerified: false } });
    }
    if (url === "/api/auth/get-session") return session;
    throw new Error("Unexpected request after registration");
  });
  const copy = getDictionary(locale).account;
  render(<AuthForm locale={locale} mode="sign-up" copy={copy} />);
  await user.type(screen.getByLabelText(copy.email), email);
  await user.type(screen.getByLabelText(copy.password, { exact: true }), "SecureWordX123");
  await user.type(screen.getByLabelText(copy.confirmPassword), "SecureWordX123");
  await user.click(screen.getByRole("button", { name: copy.createAccount }));
  return requests;
}

describe("localized account forms", () => {
  it.each([
    ["en", /check your email/i, /verification link/i, "Sign in"],
    ["tr", /E-postanı kontrol et/, /doğrulama bağlantısı/, "Giriş yap"],
  ] as const)("guides %s users through verification without resubmitting credentials", async (locale, title, hint, signIn) => {
    const requests = await submitRegistration(locale, Response.json(null));
    expect(requests).toEqual(["/api/auth/sign-up/email", "/api/auth/get-session"]);
    expect(await screen.findByRole("heading", { name: title })).toHaveFocus();
    expect(screen.getByText(hint)).toBeVisible();
    expect(screen.getByRole("link", { name: signIn })).toHaveAttribute("href", `/${locale}/sign-in`);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(getDictionary(locale).account.password)).not.toBeInTheDocument();
  });

  it("does not label failed session reads as verification or retry the password", async () => {
    const requests = await submitRegistration("en", new Response(null, { status: 503 }));
    expect(await screen.findByRole("alert")).toHaveTextContent(getDictionary("en").account.unavailable);
    expect(requests).toEqual(["/api/auth/sign-up/email", "/api/auth/get-session"]);
  });

  it.each(["en", "tr"] as const)("renders and validates the %s sign-up form", async (locale) => {
    const user = userEvent.setup();
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const copy = getDictionary(locale).account;
    render(<AuthForm locale={locale} mode="sign-up" copy={copy} />);
    await user.type(screen.getByLabelText(copy.email), "player@example.test");
    await user.type(screen.getByLabelText(copy.password, { exact: true }), "SecureWordX123");
    await user.type(screen.getByLabelText(copy.confirmPassword), "DifferentWordX1");
    await user.click(screen.getByRole("button", { name: copy.createAccount }));
    expect(screen.getByRole("alert")).toHaveTextContent(copy.passwordMismatch);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["en", "tr"] as const)("renders the %s sign-in form with generic credential errors", async (locale) => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "hidden-internal-error" }) }));
    const copy = getDictionary(locale).account;
    render(<AuthForm locale={locale} mode="sign-in" copy={copy} />);
    await user.type(screen.getByLabelText(copy.email), "player@example.test");
    await user.type(screen.getByLabelText(copy.password), "wrong");
    await user.click(screen.getByRole("button", { name: copy.signIn }));
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.invalidCredentials);
    expect(screen.queryByText("hidden-internal-error")).not.toBeInTheDocument();
  });

  it("blocks duplicate submissions while authentication is pending", async () => {
    const user = userEvent.setup();
    const fetch = vi.fn(() => new Promise(() => undefined));
    vi.stubGlobal("fetch", fetch);
    const copy = getDictionary("en").account;
    render(<AuthForm locale="en" mode="sign-in" copy={copy} />);
    await user.type(screen.getByLabelText(copy.email), "player@example.test");
    await user.type(screen.getByLabelText(copy.password), "SecureWordX123");
    const submit = screen.getByRole("button", { name: copy.signIn });
    await user.click(submit);
    await user.click(submit);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(submit).toBeDisabled();
  });
});
