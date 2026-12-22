import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ClassicGame } from "@/components/classic-game";
import { ProgressPage } from "@/components/progress-page";
import { developmentWords } from "@/content/fixtures";
import { createIdleClassicState, serializeClassicSnapshot, transitionClassic } from "@/domain/classic";
import { getDictionary } from "@/i18n/dictionaries";

function open(path: string, locale: "en" | "tr" = "en") {
  window.history.replaceState(null, "", path);
  return render(<ClassicGame dictionary={getDictionary(locale)} locale={locale} publicAccountsEnabled={false} />);
}

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });
afterEach(() => { cleanup(); sessionStorage.clear(); localStorage.clear(); });

describe("one-action entry from the hub", () => {
  it("starts guest Classic immediately and removes the start flag from the URL", async () => {
    open("/en/play?start=classic&seed=entry-seed");
    expect(await screen.findByRole("textbox", { name: "Your answer" })).toBeInTheDocument();
    expect(screen.getByText("Round 1 of 10")).toBeInTheDocument();
    expect(screen.getByText("Guest practice")).toBeInTheDocument();
    expect(document.querySelector(".seed-metric code")?.textContent).toBe("entry-seed");
    expect(window.location.search).toBe("");
  });

  it("starts guest Quick Rush immediately in Turkish", async () => {
    open("/tr/play?start=rush", "tr");
    expect(await screen.findByRole("textbox", { name: "Yanıtın" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pas/ })).toBeEnabled();
    expect(window.location.search).toBe("");
  });

  it("offers a genuine saved Classic game instead of overwriting it", async () => {
    const active = transitionClassic(createIdleClassicState("en"), { type: "START", seed: "saved", locale: "en", nowMs: Date.now() }, developmentWords);
    sessionStorage.setItem("wordx:classic:v1:en", serializeClassicSnapshot(active)!);
    open("/en/play?start=classic");
    expect(await screen.findByRole("dialog", { name: "Saved Classic game" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Your answer" })).not.toBeInTheDocument();
  });

  it("marks low time with text and an icon, not color alone", async () => {
    open("/en/play?start=classic");
    await screen.findByRole("textbox", { name: "Your answer" });
    const timer = document.querySelector(".hud-timer")!;
    expect(timer.getAttribute("data-low")).toBeNull();
    expect(timer.querySelector("svg")).not.toBeNull();
  });
});

describe("guest progress page", () => {
  it("lists only this language's local results and clears them after explicit confirmation", async () => {
    localStorage.setItem("wordx:practice-history:v1", JSON.stringify({ schemaVersion: 1, records: [
      { id: "1", mode: "rush", locale: "en", score: 2450, correct: 9, total: 11, completedAt: "2026-12-21T09:00:00.000Z" },
      { id: "2", mode: "classic", locale: "tr", score: 777, correct: 3, total: 10, completedAt: "2026-12-21T09:00:00.000Z" },
    ] }));
    const user = userEvent.setup();
    render(<ProgressPage locale="en" dictionary={getDictionary("en")} accountsEnabled={false} />);
    expect(await screen.findAllByText("2,450")).not.toHaveLength(0);
    expect(screen.queryByText("777")).not.toBeInTheDocument();
    expect(screen.getByText("Local practice · unverified")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /verified account progress/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear practice data on this device" }));
    expect(screen.getByRole("button", { name: "Keep my data" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Yes, clear it" }));
    await waitFor(() => expect(screen.getByText("Local practice data cleared.")).toBeInTheDocument());
    expect(localStorage.getItem("wordx:practice-history:v1")).toBeNull();
    expect(screen.getAllByText(/No practice games on this device yet/).length).toBeGreaterThan(0);
  });
});
