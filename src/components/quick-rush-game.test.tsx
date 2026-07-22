import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuickRushGame } from "@/components/quick-rush-game";
import { developmentWords } from "@/content/fixtures";
import {
  createIdleQuickRushState,
  serializeQuickRushSnapshot,
  transitionQuickRush,
} from "@/domain/quick-rush";
import { selectQuickRushWordsFromSeed } from "@/domain/selection";
import { getDictionary } from "@/i18n/dictionaries";

const seed = "quick-component-seed";

function renderQuick(locale: "tr" | "en" = "en") {
  window.history.replaceState(null, "", `/${locale}/play?seed=${seed}`);
  return render(
    <QuickRushGame
      dictionary={getDictionary(locale)}
      locale={locale}
      onReturn={vi.fn()}
      onPlayClassic={vi.fn()}
    />,
  );
}

async function startQuick(user: ReturnType<typeof userEvent.setup>, locale: "tr" | "en" = "en") {
  await user.click(screen.getByRole("button", {
    name: locale === "en" ? "Start Quick Rush" : "Hızlı Seri'yi başlat",
  }));
  return screen.getByRole("textbox", {
    name: locale === "en" ? "Your answer" : "Yanıtın",
  });
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubEnv("NEXT_PUBLIC_WORDX_TEST_QUICK_SECONDS", "30");
  vi.stubEnv("NEXT_PUBLIC_WORDX_TEST_TRANSITION_MS", "1000");
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllEnvs();
});

describe("Quick Rush UI", () => {
  it("renders naturally in English and Turkish", () => {
    const { unmount } = renderQuick("en");
    expect(screen.getByRole("heading", { name: "Quick Rush" })).toBeInTheDocument();
    unmount();
    renderQuick("tr");
    expect(screen.getByRole("heading", { name: "Hızlı Seri" })).toBeInTheDocument();
  });

  it("accepts Turkish keyboard characters", async () => {
    const user = userEvent.setup();
    renderQuick("tr");
    const input = await startQuick(user, "tr");
    await user.type(input, "gökkuşağı");
    expect(input).toHaveValue("gökkuşağı");
  });

  it("submits a correct answer, reveals it during transition, and disables input", async () => {
    const user = userEvent.setup();
    renderQuick();
    const input = await startQuick(user);
    const answer = selectQuickRushWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
    await user.type(input, `${answer}{Enter}`);
    expect(screen.getByText(/You earned/)).toBeInTheDocument();
    expect(screen.getByText(`${getDictionary("en").quickRush.resolvedAnswer}: ${answer}`)).toBeInTheDocument();
    expect(input).toBeDisabled();
  });

  it("clears a valid incorrect guess and applies the time penalty", async () => {
    const user = userEvent.setup();
    renderQuick();
    const input = await startQuick(user);
    await user.type(input, "wrong{Enter}");
    expect(screen.getByText("Not correct. The session loses 2 seconds.")).toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(input).toBeEnabled();
  });

  it("retains invalid input and associates its localized error", async () => {
    const user = userEvent.setup();
    renderQuick();
    const input = await startQuick(user);
    await user.type(input, "two words{Enter}");
    expect(screen.getByText("Enter one word without spaces.")).toBeInTheDocument();
    expect(input).toHaveValue("two words");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("skips once, announces the answer and penalty, and disables actions", async () => {
    const user = userEvent.setup();
    renderQuick();
    await startQuick(user);
    const answer = selectQuickRushWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
    const skip = screen.getByRole("button", { name: "Skip (−1 second)" });
    await user.click(skip);
    expect(screen.getByText(`Skipped answer: ${answer}. The session loses 1 second.`)).toBeInTheDocument();
    expect(skip).toBeDisabled();
  });

  it("shows the controlled 30-second timer threshold", async () => {
    const user = userEvent.setup();
    renderQuick();
    await startQuick(user);
    expect(screen.getByText("30 seconds remaining.")).toBeInTheDocument();
  });

  it("does not expose the unresolved answer in active HTML", async () => {
    const user = userEvent.setup();
    renderQuick();
    await startQuick(user);
    const answer = selectQuickRushWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
    expect(document.body.innerHTML.toLocaleLowerCase("en-US")).not.toContain(
      answer.toLocaleLowerCase("en-US"),
    );
  });

  it("completes safely when all fixture words are exhausted", async () => {
    vi.stubEnv("NEXT_PUBLIC_WORDX_TEST_TRANSITION_MS", "0");
    const user = userEvent.setup();
    renderQuick();
    await startQuick(user);
    const words = selectQuickRushWordsFromSeed(developmentWords, "en", seed);
    for (const word of words) {
      const input = screen.getByRole("textbox", { name: "Your answer" });
      await user.type(input, `${word.answerDisplay}{Enter}`);
      await waitFor(() => {
        const summary = screen.queryByRole("heading", { name: "Quick Rush complete" });
        const nextInput = screen.queryByRole("textbox", { name: "Your answer" });
        expect(summary !== null || nextInput?.hasAttribute("disabled") === false).toBe(true);
      });
    }
    expect(await screen.findByRole("heading", { name: "Quick Rush complete" })).toHaveFocus();
    expect(screen.getByText("All available words completed")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
  });

  it("replays the same seed after completion", async () => {
    vi.stubEnv("NEXT_PUBLIC_WORDX_TEST_TRANSITION_MS", "0");
    const user = userEvent.setup();
    renderQuick();
    await startQuick(user);
    const words = selectQuickRushWordsFromSeed(developmentWords, "en", seed);
    for (const word of words) {
      await user.type(screen.getByRole("textbox", { name: "Your answer" }), `${word.answerDisplay}{Enter}`);
      await waitFor(() => {
        const input = screen.queryByRole("textbox", { name: "Your answer" });
        const summary = screen.queryByRole("heading", { name: "Quick Rush complete" });
        expect(summary !== null || input?.hasAttribute("disabled") === false).toBe(true);
      });
    }
    await user.click(screen.getByRole("button", { name: "Replay same seed" }));
    expect(screen.getByText(seed)).toBeInTheDocument();
  });

  it("creates a new seed from a completed recovery", async () => {
    const user = userEvent.setup();
    let completed = transitionQuickRush(
      createIdleQuickRushState("en"),
      { type: "START", locale: "en", seed, nowMs: 1_000, transitionMilliseconds: 0 },
      developmentWords,
    );
    for (let index = 0; index < completed.wordIds.length; index += 1) {
      const answer = developmentWords.find((word) => word.id === completed.currentWord?.wordId)!.answerDisplay;
      completed = transitionQuickRush(completed, { type: "SUBMIT_GUESS", guess: answer, nowMs: 2_000 + index }, developmentWords);
      completed = transitionQuickRush(completed, { type: "TICK", nowMs: 2_000 + index }, developmentWords);
    }
    sessionStorage.setItem("wordx:quick-rush:v1:en", serializeQuickRushSnapshot(completed)!);
    renderQuick();
    await user.click(screen.getByRole("button", { name: "Resume Quick Rush" }));
    await user.click(screen.getByRole("button", { name: "New Quick Rush" }));
    expect(screen.queryByText(seed)).not.toBeInTheDocument();
  });

  it("offers recovery and rejects corrupt snapshots safely", () => {
    const active = transitionQuickRush(
      createIdleQuickRushState("en"),
      { type: "START", locale: "en", seed, nowMs: Date.now() },
      developmentWords,
    );
    sessionStorage.setItem("wordx:quick-rush:v1:en", serializeQuickRushSnapshot(active)!);
    renderQuick();
    expect(screen.getByRole("dialog", { name: "Saved Quick Rush" })).toBeInTheDocument();
    cleanup();

    sessionStorage.setItem("wordx:quick-rush:v1:en", "{corrupt");
    renderQuick();
    expect(screen.queryByRole("dialog", { name: "Saved Quick Rush" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start Quick Rush" })).toBeEnabled();
  });

  it("restores an expired snapshot as a focused final summary", async () => {
    const user = userEvent.setup();
    const active = transitionQuickRush(
      createIdleQuickRushState("en"),
      { type: "START", locale: "en", seed, nowMs: Date.now() - 61_000 },
      developmentWords,
    );
    sessionStorage.setItem("wordx:quick-rush:v1:en", serializeQuickRushSnapshot(active)!);
    renderQuick();
    await user.click(screen.getByRole("button", { name: "Resume Quick Rush" }));
    expect(screen.getByRole("heading", { name: "Quick Rush complete" })).toHaveFocus();
    expect(screen.getByText("The shared timer expired")).toBeInTheDocument();
  });
});
