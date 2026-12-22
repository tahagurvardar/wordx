import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LandingPage } from "@/components/landing-page";
import { dictionaries } from "@/i18n/dictionaries";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify({ state: null, persistence: "guest" }), { status: 200 }))));
});

describe("LandingPage", () => {
  it("renders the English hub with one primary play action and three distinct modes", async () => {
    render(<LandingPage locale="en" dictionary={dictionaries.en} />);
    expect(screen.getByRole("heading", { level: 1, name: dictionaries.en.landing.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Play Classic now" })).toHaveAttribute("href", "/en/play?start=classic");
    expect(screen.getByRole("link", { name: /how to play/i })).toHaveAttribute("href", "/en/how-to-play");
    expect(screen.getByRole("heading", { name: "Classic" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Quick Rush" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Daily Challenge" })).toBeInTheDocument();
    expect(screen.getByText("10 rounds · 75 s per round")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start a Rush" })).toHaveAttribute("href", "/en/play?start=rush");
    expect(await screen.findByText("Today's official attempt is open.")).toBeInTheDocument();
    expect(screen.getByText(/Resets at .+ your time \(00:00 UTC\)/)).toBeInTheDocument();
  });

  it("never invents statistics for an empty device", async () => {
    render(<LandingPage locale="en" dictionary={dictionaries.en} />);
    expect(await screen.findByText(/No practice games on this device yet/)).toBeInTheDocument();
    expect(screen.queryByText("Best Classic")).not.toBeInTheDocument();
  });

  it("shows local practice bests only from stored guest results, labelled as unverified", async () => {
    localStorage.setItem("wordx:practice-history:v1", JSON.stringify({ schemaVersion: 1, records: [
      { id: "a", mode: "classic", locale: "tr", score: 1840, correct: 8, total: 10, completedAt: "2026-12-20T10:00:00.000Z" },
      { id: "b", mode: "classic", locale: "en", score: 999, correct: 5, total: 10, completedAt: "2026-12-20T10:00:00.000Z" },
    ] }));
    render(<LandingPage locale="tr" dictionary={dictionaries.tr} />);
    expect(screen.getByRole("heading", { level: 1, name: dictionaries.tr.landing.title })).toBeInTheDocument();
    expect(screen.getByText("Hızlı düşün, kelimeyi bul.")).toBeInTheDocument();
    expect(await screen.findByText("1.840")).toBeInTheDocument();
    expect(screen.queryByText("999")).not.toBeInTheDocument();
    expect(screen.getByText(/yalnızca bu tarayıcıda saklanır ve doğrulanmaz/)).toBeInTheDocument();
  });
});
