import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LandingPage } from "@/components/landing-page";
import { dictionaries } from "@/i18n/dictionaries";

describe("LandingPage", () => {
  it("renders the English product pitch and working navigation", () => {
    render(<LandingPage locale="en" dictionary={dictionaries.en} />);
    expect(screen.getByRole("heading", { level: 1, name: dictionaries.en.landing.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /choose a mode/i })).toHaveAttribute("href", "/en/play");
    expect(screen.getByRole("link", { name: /how to play/i })).toHaveAttribute("href", "/en/how-to-play");
    expect(screen.getByRole("heading", { name: "Classic" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Quick Rush" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Daily Challenge" })).toBeInTheDocument();
  });

  it("renders the Turkish landing content without duplicating the component", () => {
    render(<LandingPage locale="tr" dictionary={dictionaries.tr} />);
    expect(screen.getByRole("heading", { level: 1, name: dictionaries.tr.landing.title })).toBeInTheDocument();
    expect(screen.getByText("Hızlı düşün, kelimeyi bul.")).toBeInTheDocument();
  });
});
