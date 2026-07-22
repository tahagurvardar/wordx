import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/components/auth-form";
import { getDictionary } from "@/i18n/dictionaries";

afterEach(() => vi.unstubAllGlobals());

describe("localized account forms", () => {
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
