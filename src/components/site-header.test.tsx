import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "@/components/site-header";
import { getDictionary } from "@/i18n/dictionaries";

const auth = vi.hoisted(() => ({ session: null as null | { user: { id: string } }, signOut: vi.fn(), useSession: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({ authClient: { useSession: () => { auth.useSession(); return { data: auth.session, isPending: false }; }, signOut: auth.signOut } }));

describe("account navigation", () => {
  beforeEach(() => { auth.session = null; auth.signOut.mockReset(); auth.useSession.mockReset(); });
  it("shows sign-in and registration to guests", () => {
    render(<SiteHeader locale="en" dictionary={getDictionary("en")} />);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Create account" })).toBeVisible();
  });
  it("shows the private account and sign-out controls to a user", () => {
    auth.session = { user: { id: "synthetic-user" } };
    render(<SiteHeader locale="tr" dictionary={getDictionary("tr")} />);
    expect(screen.getByRole("link", { name: "Hesap" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Çıkış yap" })).toBeVisible();
  });
  it("hides all account navigation without starting a session request in guest-only staging", () => {
    render(<SiteHeader locale="en" dictionary={getDictionary("en")} publicAccountsEnabled={false} />);
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Create account" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Account" })).not.toBeInTheDocument();
    expect(auth.useSession).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Play" })).toBeVisible();
  });
});
