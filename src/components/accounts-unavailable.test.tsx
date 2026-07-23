import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccountsUnavailable } from "@/components/accounts-unavailable";
import { getDictionary } from "@/i18n/dictionaries";

describe("AccountsUnavailable", () => {
  it.each(["en", "tr"] as const)("renders the temporary %s guest-demo boundary", (locale) => {
    const dictionary = getDictionary(locale);
    render(<AccountsUnavailable locale={locale} />);
    expect(screen.getByRole("heading", { name: dictionary.account.unavailable })).toBeVisible();
    expect(screen.getByText(dictionary.account.publicAccountsUnavailable)).toBeVisible();
    expect(screen.getByRole("link", { name: dictionary.navigation.play })).toHaveAttribute("href", `/${locale}/play`);
  });
});
