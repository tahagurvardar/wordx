import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/dictionaries";
import { ForgotPasswordForm, ResetPasswordForm } from "./password-recovery";

afterEach(() => vi.restoreAllMocks());

describe("password recovery", () => {
  it.each(["tr", "en"] as const)("renders and submits the %s generic forgot-password flow", async (locale) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: true }), { status: 200 })));
    const copy = getDictionary(locale).account;
    render(<ForgotPasswordForm locale={locale} copy={copy} />);
    await userEvent.type(screen.getByLabelText(copy.email), "nobody@example.invalid");
    await userEvent.click(screen.getByRole("button", { name: copy.resetPassword }));
    expect(await screen.findByText(copy.passwordResetEmailSent)).toBeInTheDocument();
  });

  it("rejects mismatched passwords before calling the server", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    const copy = getDictionary("en").account;
    render(<ResetPasswordForm locale="en" copy={copy} token="test-token" />);
    await userEvent.type(screen.getByLabelText(copy.password, { selector: "#new-password" }), "StrongPassword1");
    await userEvent.type(screen.getByLabelText(copy.confirmPassword), "DifferentPassword1");
    await userEvent.click(screen.getByRole("button", { name: copy.resetPassword }));
    expect(screen.getByRole("alert")).toHaveTextContent(copy.passwordMismatch);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("announces a successful reset and requires a fresh sign-in", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
    const copy = getDictionary("en").account;
    render(<ResetPasswordForm locale="en" copy={copy} token="test-token" />);
    await userEvent.type(screen.getByLabelText(copy.password, { selector: "#new-password" }), "StrongPassword1");
    await userEvent.type(screen.getByLabelText(copy.confirmPassword), "StrongPassword1");
    await userEvent.click(screen.getByRole("button", { name: copy.resetPassword }));
    await waitFor(() => expect(screen.getByRole("heading", { name: copy.passwordChanged })).toHaveFocus());
    expect(screen.getByText(copy.signInAgain)).toBeInTheDocument();
  });
});
