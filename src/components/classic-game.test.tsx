import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ClassicGame } from "@/components/classic-game";
import { developmentWords } from "@/content/fixtures";
import {
  createIdleClassicState,
  serializeClassicSnapshot,
  transitionClassic,
} from "@/domain/classic";
import { selectClassicWordsFromSeed } from "@/domain/selection";
import { getDictionary } from "@/i18n/dictionaries";

const seed = "component-seed";

function renderGame(locale: "tr" | "en" = "en") {
  window.history.replaceState(null, "", `/${locale}/play?seed=${seed}`);
  return render(<ClassicGame dictionary={getDictionary(locale)} locale={locale} />);
}

async function startClassic(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /start classic/i }));
  return screen.getByRole("textbox", { name: /your answer/i });
}

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("Classic game UI", () => {
  it("renders both Classic and Quick Rush as available", () => {
    renderGame();
    expect(screen.getByRole("heading", { name: "Classic" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start Classic" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Start Quick Rush" })).toBeEnabled();
  });

  it("accepts Turkish keyboard characters", async () => {
    const user = userEvent.setup();
    renderGame("tr");
    await user.click(screen.getByRole("button", { name: "Classic'i başlat" }));
    const input = screen.getByRole("textbox", { name: "Yanıtın" });
    await user.type(input, "gökkuşağı");
    expect(input).toHaveValue("gökkuşağı");
  });

  it("does not render the unresolved answer in active HTML", async () => {
    const user = userEvent.setup();
    renderGame();
    await startClassic(user);
    const answer = selectClassicWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
    expect(document.body.innerHTML.toLocaleLowerCase("en-US")).not.toContain(
      answer.toLocaleLowerCase("en-US"),
    );
  });

  it("resolves a correct normal answer and shows the score breakdown", async () => {
    const user = userEvent.setup();
    renderGame();
    const input = await startClassic(user);
    const answer = selectClassicWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
    await user.type(input, `${answer}{Enter}`);

    expect(await screen.findByText("Correct")).toBeInTheDocument();
    expect(screen.getByText("Base score")).toBeInTheDocument();
    expect(screen.getByText("Round score")).toBeInTheDocument();
    expect(screen.getByText(answer)).toBeInTheDocument();
    expect(input).toBeDisabled();
  });

  it("keeps the round active and clears a valid incorrect normal guess", async () => {
    const user = userEvent.setup();
    renderGame();
    const input = await startClassic(user);
    await user.type(input, "wrong{Enter}");
    expect(await screen.findByText(/Not correct/)).toBeInTheDocument();
    expect(input).toBeEnabled();
    expect(input).toHaveValue("");
  });

  it("associates invalid input feedback without clearing it", async () => {
    const user = userEvent.setup();
    renderGame();
    const input = await startClassic(user);
    await user.type(input, "two words{Enter}");
    expect(await screen.findByText("Enter one word without spaces.")).toBeInTheDocument();
    expect(input).toHaveValue("two words");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("reveals a letter and activates the one-use Freeze", async () => {
    const user = userEvent.setup();
    renderGame();
    await startClassic(user);
    expect(screen.getByRole("img", { name: /0 of .* letters revealed/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reveal a letter" }));
    expect(screen.getByRole("img", { name: /1 of .* letters revealed/ })).toBeInTheDocument();
    expect(screen.getByText(/One letter revealed/)).toBeInTheDocument();

    const freeze = screen.getByRole("button", { name: "Freeze for 5 seconds" });
    await user.click(freeze);
    expect(freeze).toBeDisabled();
    expect(screen.getByText(/Freeze active/)).toBeInTheDocument();
  });

  it("requires Risk confirmation and ends immediately after a failed Risk Answer", async () => {
    const user = userEvent.setup();
    renderGame();
    const input = await startClassic(user);
    await user.click(screen.getByRole("button", { name: "Risk Answer" }));
    expect(screen.getByRole("dialog", { name: "Activate Risk Answer?" })).toBeInTheDocument();
    expect(screen.getByText(/wrong answer immediately ends the round/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Activate Risk Answer" }));
    expect(screen.getAllByText("Risk mode active")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Reveal a letter" })).toBeDisabled();
    await user.type(input, "wrong{Enter}");
    expect(await screen.findByText("Risk Answer failed")).toBeInTheDocument();
    expect(input).toBeDisabled();
  });

  it("focuses the answer input when the next round begins", async () => {
    const user = userEvent.setup();
    renderGame();
    const input = await startClassic(user);
    const answer = selectClassicWordsFromSeed(developmentWords, "en", seed)[0].answerDisplay;
    await user.type(input, `${answer}{Enter}`);
    await user.click(await screen.findByRole("button", { name: "Next round" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Your answer" })).toHaveFocus());
  });

  it("completes ten rounds and renders the final summary", async () => {
    const user = userEvent.setup();
    renderGame();
    await startClassic(user);
    const words = selectClassicWordsFromSeed(developmentWords, "en", seed);
    for (const [index, word] of words.entries()) {
      const input = screen.getByRole("textbox", { name: "Your answer" });
      await user.type(input, `${word.answerDisplay}{Enter}`);
      const action = await screen.findByRole("button", {
        name: index === words.length - 1 ? "View results" : "Next round",
      });
      await user.click(action);
      if (index < words.length - 1) {
        await waitFor(() => expect(screen.getByRole("textbox", { name: "Your answer" })).toBeEnabled());
      }
    }
    expect(await screen.findByRole("heading", { name: "Classic complete" })).toBeInTheDocument();
    expect(screen.getByText("Round results")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    expect(screen.getByText(seed)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replay same seed" })).toBeEnabled();
  });

  it("offers recovery for a valid snapshot and falls back safely for corrupt data", () => {
    const active = transitionClassic(
      createIdleClassicState("en"),
      { type: "START", seed, locale: "en", nowMs: Date.now() },
      developmentWords,
    );
    sessionStorage.setItem("wordx:classic:v1:en", serializeClassicSnapshot(active)!);
    renderGame();
    expect(screen.getByRole("dialog", { name: "Saved Classic game" })).toBeInTheDocument();
    cleanup();

    sessionStorage.setItem("wordx:classic:v1:en", "{corrupt");
    renderGame();
    expect(screen.queryByRole("dialog", { name: "Saved Classic game" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start Classic" })).toBeEnabled();
  });

  it("renders natural English and Turkish mode-selection copy", () => {
    const { unmount } = renderGame("en");
    expect(screen.getByText("Classic, Quick Rush, and Daily Challenge are playable in Turkish and English.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Play Daily Challenge" })).toHaveAttribute("href", "/en/daily");
    unmount();
    renderGame("tr");
    expect(screen.getByText("Classic, Hızlı Seri ve Günlük Görev Türkçe ve İngilizce oynanabilir.")).toBeInTheDocument();
  });
});
