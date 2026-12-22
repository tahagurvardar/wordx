"use client";

import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { GAME_CONFIG } from "@/config/game";
import { developmentWords } from "@/content/fixtures";
import { validateAnswer } from "@/domain/normalization";
import {
  calculateQuickRushStatistics,
  createIdleQuickRushState,
  getQuickRushRemainingSeconds,
  restoreQuickRushSnapshot,
  serializeQuickRushSnapshot,
  transitionQuickRush,
  type QuickRushFeedback,
  type QuickRushState,
  type QuickRushWordResult,
} from "@/domain/quick-rush";
import type { SupportedLocale } from "@/domain/types";
import { formatCopy, getArenaCopy } from "@/i18n/arena";
import type { Dictionary } from "@/i18n/dictionaries";
import { Countdown, FirstGameTip, GameHud, LetterTiles, ResultHero, RoundReview, StatGrid } from "./ui/game";
import { Icon } from "./ui/icons";
import { usePracticeResult } from "./ui/practice";

const STORAGE_PREFIX = "wordx:quick-rush:v1";
const subscribeToSessionStorage = () => () => undefined;
type PersistenceStatus = "idle" | "saving" | "saved" | "guest" | "failed";

function formatMessage(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (message, [key, value]) => message.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

function createSeed(): string {
  const values = new Uint32Array(2);
  globalThis.crypto.getRandomValues(values);
  return `${Date.now().toString(36)}-${values[0].toString(36)}${values[1].toString(36)}`;
}

function configuredSessionSeconds(): number {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_WORDX_BROWSER_TEST !== "1") return GAME_CONFIG.quickRush.sessionSeconds;
  const configured = Number(process.env.NEXT_PUBLIC_WORDX_TEST_QUICK_SECONDS);
  return Number.isInteger(configured) && configured > 0 && configured <= 600
    ? configured
    : GAME_CONFIG.quickRush.sessionSeconds;
}

function configuredTransitionMilliseconds(): number {
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) return 0;
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_WORDX_BROWSER_TEST !== "1") return GAME_CONFIG.quickRush.transitionMilliseconds;
  const configured = Number(process.env.NEXT_PUBLIC_WORDX_TEST_TRANSITION_MS);
  return Number.isInteger(configured) && configured >= 0 && configured <= 10_000
    ? configured
    : GAME_CONFIG.quickRush.transitionMilliseconds;
}

function resultLabel(result: QuickRushWordResult, dictionary: Dictionary["quickRush"]): string {
  if (result.outcome === "correct") return dictionary.correct;
  if (result.outcome === "skipped") return dictionary.skipped;
  return dictionary.timedOut;
}

function feedbackText(
  feedback: QuickRushFeedback | null,
  dictionary: Dictionary["quickRush"],
  number: Intl.NumberFormat,
  resolvedAnswer: string | null,
): string {
  if (!feedback) return "";
  if (feedback.kind === "invalid") {
    if (feedback.reason === "empty") return dictionary.invalidEmpty;
    if (feedback.reason === "internal-space") return dictionary.invalidSpace;
    return dictionary.invalidCharacter;
  }
  if (feedback.kind === "incorrect") {
    return formatMessage(dictionary.incorrectFeedback, {
      seconds: number.format(feedback.penaltySeconds),
    });
  }
  if (feedback.kind === "correct") {
    return formatMessage(dictionary.correctFeedback, { points: number.format(feedback.points) });
  }
  return formatMessage(dictionary.skippedFeedback, {
    answer: resolvedAnswer ?? "",
    seconds: number.format(feedback.penaltySeconds),
  });
}

export function QuickRushGame({
  dictionary,
  locale,
  publicAccountsEnabled = true,
  autoStart = false,
  onReturn,
  onPlayClassic,
}: {
  dictionary: Dictionary;
  locale: SupportedLocale;
  publicAccountsEnabled?: boolean;
  autoStart?: boolean;
  onReturn: () => void;
  onPlayClassic: () => void;
}) {
  const [state, dispatch] = useReducer(
    (current: QuickRushState, action: Parameters<typeof transitionQuickRush>[1]) =>
      transitionQuickRush(current, action, developmentWords),
    createIdleQuickRushState(locale),
  );
  const [guess, setGuess] = useState("");
  const [ignoreStoredSession, setIgnoreStoredSession] = useState(false);
  const [persistenceStatus, setPersistenceStatus] = useState<PersistenceStatus>("idle");
  const persistedSnapshotRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const initialSeedRef = useRef<string | null>(null);
  const storageKey = `${STORAGE_PREFIX}:${locale}`;
  const storedSnapshot = useSyncExternalStore(
    subscribeToSessionStorage,
    () => sessionStorage.getItem(storageKey),
    () => null,
  );
  const recovery = useMemo(
    () => storedSnapshot
      ? restoreQuickRushSnapshot(storedSnapshot, 0, developmentWords)
      : null,
    [storedSnapshot],
  );
  const number = useMemo(
    () => new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US"),
    [locale],
  );

  const currentWord = state.currentWord
    ? developmentWords.find((word) => word.id === state.currentWord?.wordId) ?? null
    : null;
  const latestResult = state.results.at(-1) ?? null;
  const resolvedWord = latestResult
    ? developmentWords.find((word) => word.id === latestResult.wordId) ?? null
    : null;
  const remainingSeconds = getQuickRushRemainingSeconds(state, state.clockNowMs);
  const correctCount = state.results.filter((result) => result.outcome === "correct").length;
  const skippedCount = state.results.filter((result) => result.outcome === "skipped").length;
  const feedback = feedbackText(
    state.feedback,
    dictionary.quickRush,
    number,
    state.phase === "transitioning" ? resolvedWord?.answerDisplay ?? null : null,
  );
  const invalidFeedback = state.feedback?.kind === "invalid";

  useEffect(() => {
    initialSeedRef.current = new URLSearchParams(window.location.search).get("seed");
  }, []);

  useEffect(() => {
    const serialized = serializeQuickRushSnapshot(state);
    if (serialized) sessionStorage.setItem(storageKey, serialized);
  }, [state, storageKey]);

  useEffect(() => {
    if (state.phase !== "completed" || !publicAccountsEnabled) return;
    const snapshot = serializeQuickRushSnapshot(state);
    if (!snapshot || persistedSnapshotRef.current === snapshot) return;
    persistedSnapshotRef.current = snapshot;
    const completionKey = `${storageKey}:completion-id`;
    const idempotencyKey = sessionStorage.getItem(completionKey) ?? crypto.randomUUID();
    sessionStorage.setItem(completionKey, idempotencyKey);
    setPersistenceStatus("saving");
    void (async () => {
      try {
        const sessionResponse = await fetch("/api/auth/get-session", { cache: "no-store" });
        if (!await sessionResponse.json()) { setPersistenceStatus("guest"); return; }
        const result = await fetch("/api/progress/quick-rush", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idempotencyKey, snapshot }) });
        setPersistenceStatus(result.ok ? "saved" : result.status === 401 ? "guest" : "failed");
      } catch { setPersistenceStatus("failed"); }
    })();
  }, [publicAccountsEnabled, state, storageKey]);

  useEffect(() => {
    if (state.phase !== "active" && state.phase !== "transitioning") return;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const tick = () => {
      dispatch({ type: "TICK", nowMs: Date.now() });
      timerId = setTimeout(tick, 100);
    };
    timerId = setTimeout(tick, 50);
    const onVisibility = () => dispatch({ type: "TICK", nowMs: Date.now() });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (timerId) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [state.deadlineMs, state.phase, state.transitionUntilMs]);

  useEffect(() => {
    if (state.phase === "active") inputRef.current?.focus();
  }, [state.currentWordIndex, state.phase]);

  useEffect(() => {
    if (state.phase === "completed") summaryRef.current?.focus();
  }, [state.phase]);

  const startGame = (seed?: string) => {
    const querySeed = initialSeedRef.current;
    initialSeedRef.current = null;
    if (querySeed) window.history.replaceState(null, "", window.location.pathname);
    sessionStorage.removeItem(storageKey);
    sessionStorage.setItem(`${storageKey}:completion-id`, crypto.randomUUID());
    persistedSnapshotRef.current = null;
    setPersistenceStatus("idle");
    setIgnoreStoredSession(true);
    setGuess("");
    dispatch({
      type: "START",
      locale,
      seed: seed ?? querySeed ?? createSeed(),
      nowMs: Date.now(),
      sessionSeconds: configuredSessionSeconds(),
      transitionMilliseconds: configuredTransitionMilliseconds(),
    });
  };

  const startGameRef = useRef(startGame);
  useEffect(() => { startGameRef.current = startGame; });
  useEffect(() => {
    // Opened from the hub: start immediately unless a genuine saved session exists.
    if (!autoStart || sessionStorage.getItem(storageKey)) return;
    const timer = window.setTimeout(() => startGameRef.current(), 0);
    return () => window.clearTimeout(timer);
  }, [autoStart, storageKey]);

  const submitGuess = (event: FormEvent) => {
    event.preventDefault();
    if (state.phase !== "active" || guess.trim().length === 0) return;
    if (validateAnswer(guess, locale).valid) setGuess("");
    dispatch({ type: "SUBMIT_GUESS", guess, nowMs: Date.now() });
  };

  const timerAnnouncement =
    state.phase === "completed" && state.completionReason === "timer_expired"
      ? dictionary.quickRush.timerExpired
      : remainingSeconds > 0 && remainingSeconds <= 5
        ? dictionary.quickRush.timerFive
        : remainingSeconds > 5 && remainingSeconds <= 10
          ? dictionary.quickRush.timerTen
          : remainingSeconds > 10 && remainingSeconds <= 30
            ? dictionary.quickRush.timerThirty
            : "";

  const copy = getArenaCopy(locale);

  if (recovery && !ignoreStoredSession && state.phase === "idle") {
    return (
      <main className="inner-page shell classic-shell" data-mode="rush">
        <section className="recovery-panel" role="dialog" aria-labelledby="quick-recovery-title">
          <p className="eyebrow"><Icon name="refresh" size={16} />{dictionary.landing.modes.quickRush.name}</p>
          <h1 id="quick-recovery-title">{dictionary.quickRush.resumeTitle}</h1>
          <p>{dictionary.quickRush.resumeBody}</p>
          <div className="action-row">
            <button className="button button-primary" onClick={() => {
              const restored = storedSnapshot
                ? restoreQuickRushSnapshot(storedSnapshot, Date.now(), developmentWords)
                : null;
              initialSeedRef.current = null;
              window.history.replaceState(null, "", window.location.pathname);
              setIgnoreStoredSession(true);
              if (restored) dispatch({ type: "RESTORE", state: restored });
              else startGame();
            }}>{dictionary.quickRush.resumeAction}</button>
            <button className="button button-secondary" onClick={() => {
              initialSeedRef.current = null;
              window.history.replaceState(null, "", window.location.pathname);
              startGame();
            }}>{dictionary.quickRush.discardAction}</button>
          </div>
        </section>
      </main>
    );
  }

  if (state.phase === "idle") {
    return (
      <main className="inner-page shell quick-start-page" data-mode="rush">
        <section className="mode-intro">
          <p className="eyebrow"><Icon name="bolt" size={16} />{dictionary.landing.modes.quickRush.name}</p>
          <h1>{dictionary.quickRush.title}</h1>
          <p>{dictionary.quickRush.intro}</p>
          <p className="mode-facts">{formatCopy(copy.hub.rushFacts, { seconds: GAME_CONFIG.quickRush.sessionSeconds })}</p>
          <div className="quick-start-actions">
            <button className="button button-primary button-large" onClick={() => startGame()}><Icon name="bolt" size={18} />{dictionary.quickRush.startAction}</button>
            <button className="button button-ghost" onClick={onReturn}>{dictionary.quickRush.returnModes}</button>
          </div>
        </section>
      </main>
    );
  }

  if (state.phase === "completed") {
    return (
      <QuickRushSummary
        state={state}
        dictionary={dictionary}
        locale={locale}
        persistenceStatus={publicAccountsEnabled ? persistenceStatus : "guest"}
        recordId={sessionStorage.getItem(`${storageKey}:completion-id`) ?? state.seed}
        headingRef={summaryRef}
        onNew={() => startGame()}
        onReplay={() => startGame(state.seed)}
        onReturn={() => { sessionStorage.removeItem(storageKey); setIgnoreStoredSession(true); dispatch({ type: "RETURN" }); onReturn(); }}
        onPlayClassic={onPlayClassic}
      />
    );
  }

  if (!currentWord || !state.currentWord) return null;
  const characters = Array.from(currentWord.answerDisplay);
  const transitioning = state.phase === "transitioning";

  return (
    <main className={`game-page quick-rush-page shell${transitioning ? " is-transitioning" : ""}`} data-mode="rush">
      <GameHud
        mode="rush"
        modeLabel={dictionary.landing.modes.quickRush.name}
        badge={copy.hud.guestPractice}
        progress={{ label: `${dictionary.quickRush.wordProgress} ${number.format(state.currentWordIndex + 1)} / ${number.format(state.wordIds.length)}`, value: 0, max: 1, indeterminate: true }}
        timer={<Countdown seconds={number.format(remainingSeconds)} label={dictionary.quickRush.time} unit={dictionary.quickRush.seconds}
          low={remainingSeconds <= 10} lowLabel={copy.hud.timeLow} />}
        score={{ label: dictionary.quickRush.score, value: number.format(state.score) }}
      >
        <dl className="hud-tally">
          <div><dt>{dictionary.quickRush.correctCount}</dt><dd>{number.format(correctCount)}</dd></div>
          <div><dt>{dictionary.quickRush.skippedCount}</dt><dd>{number.format(skippedCount)}</dd></div>
          <div><dt>{dictionary.quickRush.incorrectCount}</dt><dd>{number.format(state.incorrectAttempts)}</dd></div>
        </dl>
      </GameHud>
      <div className="rush-meter" aria-hidden="true"><span style={{ width: `${Math.max(0, Math.min(100, (remainingSeconds / configuredSessionSeconds()) * 100))}%` }} /></div>
      <section className="game-card" aria-labelledby="quick-clue-heading">
        <div className="clue-panel">
          <p className="clue-label" id="quick-clue-heading">{dictionary.quickRush.clue}</p>
          <h1 className="clue-text">{currentWord.clue}</h1>
          <p className="quick-category">{dictionary.quickRush.category}: <strong>{currentWord.category}</strong></p>
          <p className="answer-length">{dictionary.quickRush.answerLength}: <strong>{number.format(characters.length)} {dictionary.quickRush.letters}</strong></p>
          <LetterTiles
            label={formatMessage(dictionary.quickRush.maskedStatus, { total: characters.length })}
            letters={characters.map((character) => ({ character, visible: transitioning }))}
          />
        </div>
        <form className="answer-form" onSubmit={submitGuess}>
          <label htmlFor="quick-rush-answer">{dictionary.quickRush.answerLabel}</label>
          <div className="answer-entry">
            <input
              ref={inputRef}
              id="quick-rush-answer"
              name="answer"
              value={guess}
              onChange={(event) => setGuess(event.target.value)}
              placeholder={dictionary.quickRush.answerPlaceholder}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              lang={locale}
              disabled={transitioning}
              aria-invalid={invalidFeedback || undefined}
              aria-describedby={feedback ? "quick-rush-feedback" : undefined}
            />
            <button className="button button-primary" type="submit" disabled={transitioning || guess.trim().length === 0}>{dictionary.quickRush.submit}</button>
          </div>
        </form>
        <div className="action-bar">
          <button
            className="button button-tool quick-skip"
            disabled={transitioning}
            onClick={() => { setGuess(""); dispatch({ type: "SKIP", nowMs: Date.now() }); }}
          >
            <Icon name="skip" size={18} />{formatMessage(dictionary.quickRush.skip, { seconds: GAME_CONFIG.quickRush.skipTimePenaltySeconds })}
          </button>
        </div>
        <p id="quick-rush-feedback" className="game-feedback" role="status" aria-live="polite" data-kind={state.feedback?.kind}>{feedback}</p>
        {transitioning && latestResult && resolvedWord && (
          <section className="quick-transition" aria-live="polite" data-success={latestResult.outcome === "correct" || undefined}>
            <strong><Icon name={latestResult.outcome === "correct" ? "check" : "skip"} size={16} />{resultLabel(latestResult, dictionary.quickRush)}</strong>
            <span>{dictionary.quickRush.resolvedAnswer}: {resolvedWord.answerDisplay}</span>
          </section>
        )}
      </section>
      <FirstGameTip
        id="rush"
        label={copy.tips.label}
        text={formatCopy(copy.tips.rush, {
          seconds: GAME_CONFIG.quickRush.sessionSeconds,
          wrong: GAME_CONFIG.quickRush.incorrectTimePenaltySeconds,
          skip: GAME_CONFIG.quickRush.skipTimePenaltySeconds,
        })}
        dismissLabel={copy.tips.dismiss}
      />
      <details className="session-details">
        <summary>{copy.hud.sessionDetails}</summary>
        <p className="seed-metric"><span>{dictionary.quickRush.sessionSeed}</span><code>{state.seed}</code></p>
      </details>
      <p className="sr-only" role="status" aria-live="polite">{timerAnnouncement}</p>
    </main>
  );
}

function QuickRushSummary({
  state,
  dictionary,
  locale,
  persistenceStatus,
  recordId,
  headingRef,
  onNew,
  onReplay,
  onReturn,
  onPlayClassic,
}: {
  state: QuickRushState;
  dictionary: Dictionary;
  locale: SupportedLocale;
  persistenceStatus: PersistenceStatus;
  recordId: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onNew: () => void;
  onReplay: () => void;
  onReturn: () => void;
  onPlayClassic: () => void;
}) {
  const stats = calculateQuickRushStatistics(state);
  const copy = getArenaCopy(locale);
  const localeTag = locale === "tr" ? "tr-TR" : "en-US";
  const number = useMemo(() => new Intl.NumberFormat(localeTag, { maximumFractionDigits: 1 }), [localeTag]);
  const percent = new Intl.NumberFormat(localeTag, { style: "percent", maximumFractionDigits: 1 });
  const record = useMemo(() => persistenceStatus === "guest" ? {
    id: `rush:${recordId}`, mode: "rush" as const, locale, score: stats.totalScore,
    correct: stats.correctAnswers, total: stats.wordsAttempted, completedAt: new Date().toISOString(),
  } : null, [locale, persistenceStatus, recordId, stats.correctAnswers, stats.totalScore, stats.wordsAttempted]);
  const comparison = usePracticeResult(record, copy, number.format);
  const words = new Map(developmentWords.map((word) => [word.id, word]));
  const timeValue = (milliseconds: number | null) =>
    milliseconds === null
      ? dictionary.quickRush.noCorrectAnswers
      : `${number.format(milliseconds / 1_000)} ${dictionary.quickRush.seconds}`;
  const items = [
    [dictionary.quickRush.completionReason, stats.completionReason === "pool_completed" ? dictionary.quickRush.poolReason : dictionary.quickRush.timerReason],
    [dictionary.quickRush.sessionDuration, timeValue(stats.durationMs)],
    [dictionary.quickRush.correctAnswers, number.format(stats.correctAnswers)],
    [dictionary.quickRush.skippedWords, number.format(stats.skippedWords)],
    [dictionary.quickRush.incorrectAttempts, number.format(stats.incorrectAttempts)],
    [dictionary.quickRush.accuracy, percent.format(stats.accuracy)],
    [dictionary.quickRush.averageCorrectTime, timeValue(stats.correctAnswers > 0 ? stats.averageCorrectMs : null)],
    [dictionary.quickRush.fastestCorrectTime, timeValue(stats.fastestCorrectMs)],
    [dictionary.quickRush.wordsAttempted, number.format(stats.wordsAttempted)],
  ] as const;
  const status = persistenceStatus === "saved" ? dictionary.account.progressSaved : persistenceStatus === "guest" ? dictionary.account.deviceLocal : persistenceStatus === "failed" ? dictionary.account.savingFailed : persistenceStatus === "saving" ? dictionary.account.crossDevice : "";
  return (
    <main className="inner-page shell summary-page quick-summary-page" data-mode="rush">
      <ResultHero
        mode="rush"
        eyebrow={dictionary.landing.modes.quickRush.name}
        title={dictionary.quickRush.summaryTitle}
        intro={dictionary.quickRush.summaryIntro}
        scoreLabel={dictionary.quickRush.score}
        score={number.format(stats.totalScore)}
        headingRef={headingRef}
        status={<p className="persistence-status" role="status">{status}</p>}
        comparison={comparison}
      />
      <div className="summary-actions">
        <button className="button button-primary" onClick={onNew}><Icon name="bolt" size={16} />{dictionary.quickRush.newGame}</button>
        <button className="button button-secondary" onClick={onReplay}>{dictionary.quickRush.replaySeed}</button>
        <button className="button button-secondary" onClick={onPlayClassic}>{dictionary.quickRush.playClassic}</button>
        <button className="button button-ghost" onClick={onReturn}>{dictionary.quickRush.returnModes}</button>
      </div>
      <StatGrid label={dictionary.quickRush.summaryTitle} items={items} />
      <p className="accuracy-detail">{dictionary.quickRush.accuracyDetail}</p>
      <p className="summary-seed"><span>{dictionary.quickRush.sessionSeed}</span><code>{state.seed}</code></p>
      <RoundReview
        id="quick-results-title"
        title={dictionary.quickRush.wordResults}
        rows={state.results.map((result) => ({
          key: result.sequence,
          label: `${dictionary.quickRush.wordProgress} ${number.format(result.sequence)}`,
          answer: words.get(result.wordId)?.answerDisplay,
          outcome: resultLabel(result, dictionary.quickRush),
          success: result.outcome === "correct",
          score: number.format(result.score.total),
        }))}
      />
    </main>
  );
}
