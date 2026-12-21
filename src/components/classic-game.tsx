"use client";

import Link from "next/link";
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
import {
  calculateClassicStatistics,
  createIdleClassicState,
  getFreezeRemainingMilliseconds,
  getRemainingSeconds,
  restoreClassicSnapshot,
  serializeClassicSnapshot,
  transitionClassic,
  type ClassicFeedback,
  type ClassicRoundResult,
  type ClassicSessionState,
} from "@/domain/classic";
import type { SupportedLocale, WordEntry } from "@/domain/types";
import type { Dictionary } from "@/i18n/dictionaries";
import { validateAnswer } from "@/domain/normalization";
import { VerifiedGame } from "./verified-game";
import { QuickRushGame } from "@/components/quick-rush-game";

const STORAGE_PREFIX = "wordx:classic:v1";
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

function configuredRoundSeconds(): number {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_WORDX_BROWSER_TEST !== "1") return GAME_CONFIG.classic.roundSeconds;
  const configured = Number(process.env.NEXT_PUBLIC_WORDX_TEST_ROUND_SECONDS);
  return Number.isInteger(configured) && configured > 0 && configured <= 600
    ? configured
    : GAME_CONFIG.classic.roundSeconds;
}

function feedbackText(
  feedback: ClassicFeedback | null,
  dictionary: Dictionary["classic"],
  number: Intl.NumberFormat,
): string {
  if (!feedback) return "";
  if (feedback.kind === "invalid") {
    if (feedback.reason === "empty") return dictionary.invalidEmpty;
    if (feedback.reason === "internal-space") return dictionary.invalidSpace;
    return dictionary.invalidCharacter;
  }
  if (feedback.kind === "incorrect") {
    return formatMessage(dictionary.incorrectFeedback, { points: number.format(feedback.penalty) });
  }
  if (feedback.kind === "reveal") {
    return formatMessage(dictionary.revealFeedback, { points: number.format(feedback.penalty) });
  }
  if (feedback.kind === "freeze") return dictionary.freezeFeedback;
  return dictionary.riskFeedback;
}

function outcomeText(result: ClassicRoundResult, dictionary: Dictionary["classic"]): string {
  if (result.outcome === "correct") return dictionary.correct;
  if (result.outcome === "risk_failed") return dictionary.riskFailed;
  return dictionary.timedOut;
}

export function ClassicGame({
  dictionary,
  locale,
  signedIn = false,
  publicAccountsEnabled = true,
}: {
  dictionary: Dictionary;
  locale: SupportedLocale;
  signedIn?: boolean;
  publicAccountsEnabled?: boolean;
}) {
  const [state, dispatch] = useReducer(
    (current: ClassicSessionState, action: Parameters<typeof transitionClassic>[1]) =>
      transitionClassic(current, action, developmentWords),
    createIdleClassicState(locale),
  );
  const [official, setOfficial] = useState<"CLASSIC" | "QUICK_RUSH" | null>(null);
  const [guess, setGuess] = useState("");
  const [riskConfirmation, setRiskConfirmation] = useState(false);
  const [showQuickRush, setShowQuickRush] = useState(false);
  const [ignoreStoredSession, setIgnoreStoredSession] = useState(false);
  const [persistenceStatus, setPersistenceStatus] = useState<PersistenceStatus>("idle");
  const persistedSnapshotRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const initialSeedRef = useRef<string | null>(null);
  const storageKey = `${STORAGE_PREFIX}:${locale}`;
  const storedSnapshot = useSyncExternalStore(
    subscribeToSessionStorage,
    () => sessionStorage.getItem(storageKey),
    () => null,
  );
  const recovery = useMemo(
    () => storedSnapshot ? restoreClassicSnapshot(storedSnapshot, 0, developmentWords) : null,
    [storedSnapshot],
  );
  const number = useMemo(() => new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US"), [locale]);

  const currentWord = state.currentRound
    ? developmentWords.find((word) => word.id === state.currentRound?.wordId) ?? null
    : null;
  const latestResult = state.rounds.at(-1) ?? null;
  const nowMs = state.clockNowMs;
  const remainingSeconds =
    state.phase === "resolved" && latestResult
      ? latestResult.remainingSeconds
      : getRemainingSeconds(state, nowMs);
  const freezeRemainingSeconds = Math.ceil(getFreezeRemainingMilliseconds(state, nowMs) / 1_000);
  const isFrozen = state.phase === "active" && freezeRemainingSeconds > 0;
  const isResolved = state.phase === "resolved";
  const feedback = feedbackText(state.feedback, dictionary.classic, number);
  const invalidFeedback = state.feedback?.kind === "invalid";

  useEffect(() => {
    initialSeedRef.current = new URLSearchParams(window.location.search).get("seed");
  }, []);

  useEffect(() => {
    const serialized = serializeClassicSnapshot(state);
    if (serialized) sessionStorage.setItem(storageKey, serialized);
  }, [state, storageKey]);

  useEffect(() => {
    if (state.phase !== "completed" || !publicAccountsEnabled) return;
    const snapshot = serializeClassicSnapshot(state);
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
        const result = await fetch("/api/progress/classic", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idempotencyKey, snapshot }) });
        setPersistenceStatus(result.ok ? "saved" : result.status === 401 ? "guest" : "failed");
      } catch { setPersistenceStatus("failed"); }
    })();
  }, [publicAccountsEnabled, state, storageKey]);

  useEffect(() => {
    if (state.phase !== "active") return;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const tick = () => {
      dispatch({ type: "TICK", nowMs: Date.now() });
      timerId = setTimeout(tick, 250);
    };
    timerId = setTimeout(tick, 100);
    const onVisibility = () => dispatch({ type: "TICK", nowMs: Date.now() });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (timerId) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [state.phase, state.currentRound?.deadlineMs, state.currentRound?.frozenUntilMs]);

  useEffect(() => {
    if (state.phase === "intermission") dispatch({ type: "BEGIN_ROUND", nowMs: Date.now() });
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== "active") return;
    inputRef.current?.focus();
  }, [state.currentRoundIndex, state.phase]);

  useEffect(() => {
    if (!riskConfirmation) return;
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRiskConfirmation(false);
    };
    window.addEventListener("keydown", cancelOnEscape);
    return () => window.removeEventListener("keydown", cancelOnEscape);
  }, [riskConfirmation]);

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
    setRiskConfirmation(false);
    dispatch({
      type: "START",
      seed: seed ?? querySeed ?? createSeed(),
      locale,
      nowMs: Date.now(),
      roundSeconds: configuredRoundSeconds(),
    });
  };

  const submitGuess = (event: FormEvent) => {
    event.preventDefault();
    if (state.phase !== "active" || guess.trim().length === 0) return;
    if (validateAnswer(guess, locale).valid && !state.currentRound?.riskActivated) setGuess("");
    dispatch({ type: "SUBMIT_GUESS", guess, nowMs: Date.now() });
  };

  const timerAnnouncement =
    latestResult?.outcome === "timed_out" && state.phase === "resolved"
      ? dictionary.classic.timerExpired
      : state.phase === "active" && remainingSeconds > 0 && remainingSeconds <= 5
        ? dictionary.classic.timerFive
        : state.phase === "active" && remainingSeconds > 5 && remainingSeconds <= 10
          ? dictionary.classic.timerTen
          : "";

  if (official) return <VerifiedGame locale={locale} mode={official} dictionary={dictionary} onReturn={() => setOfficial(null)} />;

  if (showQuickRush && state.phase === "idle") {
    return (
      <QuickRushGame
        dictionary={dictionary}
        locale={locale}
        publicAccountsEnabled={publicAccountsEnabled}
        onReturn={() => setShowQuickRush(false)}
        onPlayClassic={() => { setShowQuickRush(false); startGame(); }}
      />
    );
  }

  if (!signedIn && recovery && !ignoreStoredSession && state.phase === "idle") {
    return (
      <main className="inner-page shell classic-shell">
        <section className="recovery-panel" role="dialog" aria-labelledby="recovery-title">
          <p className="eyebrow"><span aria-hidden="true" />{dictionary.landing.modes.classic.name}</p>
          <h1 id="recovery-title">{dictionary.classic.resumeTitle}</h1>
          <p>{dictionary.classic.resumeBody}</p>
          <div className="action-row">
            <button className="button button-primary" onClick={() => {
              const restored = storedSnapshot
                ? restoreClassicSnapshot(storedSnapshot, Date.now(), developmentWords)
                : null;
              setIgnoreStoredSession(true);
              if (restored) dispatch({ type: "RESTORE", state: restored });
              else startGame();
            }}>
              {dictionary.classic.resumeAction}
            </button>
            <button className="button button-secondary" onClick={() => startGame()}>
              {dictionary.classic.discardAction}
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (state.phase === "idle") {
    return (
      <main className="inner-page shell">
        <header className="page-heading">
          <p className="eyebrow"><span aria-hidden="true" />{dictionary.play.eyebrow}</p>
          <h1>{dictionary.play.title}</h1>
          <p>{dictionary.play.intro}</p>
        </header>
        <div className="selection-grid">
          <article className="selection-card selection-card-accent">
            <div className="selection-topline"><span className="selection-number">01</span><span className="status-badge">{dictionary.play.availableNext}</span></div>
            <h2>{dictionary.landing.modes.classic.name}</h2>
            <p>{dictionary.play.classicDescription}</p>
            <ul>{dictionary.play.classicDetails.map((detail) => <li key={detail}>{detail}</li>)}</ul>
            <button className="button button-primary mode-action" onClick={() => signedIn ? setOfficial("CLASSIC") : startGame()}>{dictionary.play.startClassic}</button>
          </article>
          <article className="selection-card selection-card-accent">
            <div className="selection-topline"><span className="selection-number">02</span><span className="status-badge">{dictionary.play.comingNext}</span></div>
            <h2>{dictionary.landing.modes.quickRush.name}</h2>
            <p>{dictionary.play.quickRushDescription}</p>
            <ul>{dictionary.play.quickRushDetails.map((detail) => <li key={detail}>{detail}</li>)}</ul>
            <button className="button button-primary mode-action" onClick={() => signedIn ? setOfficial("QUICK_RUSH") : setShowQuickRush(true)}>{dictionary.play.startQuickRush}</button>
          </article>
          <article className="selection-card selection-card-accent">
            <div className="selection-topline"><span className="selection-number">03</span><span className="status-badge">{dictionary.play.availableNext}</span></div>
            <h2>{dictionary.landing.modes.daily.name}</h2>
            <p>{dictionary.play.dailyDescription}</p>
            <ul>{dictionary.play.dailyDetails.map((detail) => <li key={detail}>{detail}</li>)}</ul>
            <Link className="button button-primary mode-action" href={`/${locale}/daily`}>{dictionary.play.startDaily}</Link>
          </article>
        </div>
        <p className="phase-note" role="status">{dictionary.play.statusNote}</p>
      </main>
    );
  }

  if (state.phase === "completed") {
    return (
      <ClassicSummary
        state={state}
        dictionary={dictionary}
        locale={locale}
        persistenceStatus={publicAccountsEnabled ? persistenceStatus : "guest"}
        onNew={() => startGame()}
        onReplay={() => startGame(state.seed)}
        onReturn={() => { sessionStorage.removeItem(storageKey); setIgnoreStoredSession(true); dispatch({ type: "RETURN_TO_MODES" }); }}
      />
    );
  }

  if (!currentWord || !state.currentRound) return null;

  const characters = Array.from(currentWord.answerDisplay);
  const revealed = new Set(state.currentRound.revealedIndices);
  const allRevealed = revealed.size >= characters.length;
  const inputDisabled = state.phase !== "active";
  const riskActive = state.currentRound.riskActivated;

  return (
    <main className={`classic-page shell${riskActive ? " is-risk" : ""}${isFrozen ? " is-frozen" : ""}`}>
      <div
        className="classic-progress"
        role="progressbar"
        aria-label={`${dictionary.classic.round} ${state.currentRoundIndex + 1} ${dictionary.classic.of} ${GAME_CONFIG.classic.rounds}`}
        aria-valuemin={1}
        aria-valuemax={GAME_CONFIG.classic.rounds}
        aria-valuenow={state.currentRoundIndex + 1}
      >
        <span style={{ width: `${((state.currentRoundIndex + 1) / GAME_CONFIG.classic.rounds) * 100}%` }} />
      </div>
      <div className="classic-layout">
        <section className="game-card" aria-labelledby="clue-heading">
          <div className="game-kicker">
            <span>{dictionary.classic.round} {number.format(state.currentRoundIndex + 1)} {dictionary.classic.of} {number.format(GAME_CONFIG.classic.rounds)}</span>
            {riskActive && <strong className="risk-badge">{dictionary.classic.riskMode}</strong>}
          </div>
          <p className="clue-label" id="clue-heading">{dictionary.classic.clue}</p>
          <h1 className="clue-text">{currentWord.clue}</h1>
          <p className="answer-length">{dictionary.classic.answerLength}: <strong>{number.format(characters.length)} {dictionary.classic.letters}</strong></p>
          <div
            className="masked-word"
            role="img"
            aria-label={formatMessage(dictionary.classic.maskedStatus, { revealed: revealed.size, total: characters.length })}
          >
            {characters.map((character, index) => (
              <span className={revealed.has(index) || isResolved ? "is-visible" : ""} aria-hidden="true" key={index}>
                {revealed.has(index) || isResolved ? character : "•"}
              </span>
            ))}
          </div>
          <form className="answer-form" onSubmit={submitGuess}>
            <label htmlFor="classic-answer">{dictionary.classic.answerLabel}</label>
            <div className="answer-entry">
              <input
                ref={inputRef}
                id="classic-answer"
                name="answer"
                value={guess}
                onChange={(event) => setGuess(event.target.value)}
                placeholder={dictionary.classic.answerPlaceholder}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={inputDisabled}
                aria-invalid={invalidFeedback || undefined}
                aria-describedby={feedback ? "classic-feedback" : undefined}
              />
              <button className="button button-primary" type="submit" disabled={inputDisabled || guess.trim().length === 0}>{dictionary.classic.submit}</button>
            </div>
          </form>
          <div className="mechanic-actions">
            <button className="button button-secondary" disabled={inputDisabled || riskActive || allRevealed} onClick={() => dispatch({ type: "REVEAL", nowMs: Date.now() })}>{dictionary.classic.reveal}</button>
            <button className="button button-secondary" disabled={inputDisabled || state.freezeUsed} onClick={() => dispatch({ type: "FREEZE", nowMs: Date.now() })}>{dictionary.classic.freeze}</button>
            <button className="button risk-button" disabled={inputDisabled || riskActive} onClick={() => setRiskConfirmation(true)}>{dictionary.classic.risk}</button>
          </div>
          {(state.freezeUsed || isFrozen || riskActive) && (
            <p className="mechanic-status">
              {isFrozen
                ? formatMessage(dictionary.classic.freezeActive, { seconds: freezeRemainingSeconds })
                : riskActive
                  ? dictionary.classic.riskMode
                  : dictionary.classic.freezeUsed}
            </p>
          )}
          {riskConfirmation && state.phase === "active" && (
            <section className="risk-confirmation" role="dialog" aria-labelledby="risk-confirm-title">
              <h2 id="risk-confirm-title">{dictionary.classic.riskConfirmTitle}</h2>
              <p>{dictionary.classic.riskConfirmBody}</p>
              <div className="action-row">
                <button className="button risk-button" onClick={() => { dispatch({ type: "ACTIVATE_RISK", nowMs: Date.now() }); setRiskConfirmation(false); }}>{dictionary.classic.riskConfirmAction}</button>
                <button className="button button-secondary" onClick={() => setRiskConfirmation(false)}>{dictionary.classic.cancel}</button>
              </div>
            </section>
          )}
          <p id="classic-feedback" className="game-feedback" role="status" aria-live="polite">{feedback}</p>
          {isResolved && latestResult && (
            <RoundResolution
              result={latestResult}
              word={currentWord}
              gameScore={state.score}
              finalRound={state.currentRoundIndex === GAME_CONFIG.classic.rounds - 1}
              dictionary={dictionary.classic}
              number={number}
              onAdvance={() => { setGuess(""); setRiskConfirmation(false); dispatch({ type: "ADVANCE", nowMs: Date.now() }); }}
            />
          )}
        </section>
        <aside className="status-panel" aria-label={dictionary.classic.score}>
          <div><span>{dictionary.classic.score}</span><strong>{number.format(state.score)}</strong></div>
          <div><span>{dictionary.classic.combo}</span><strong>{number.format(state.combo)}</strong></div>
          <div className="timer-metric"><span>{dictionary.classic.time}</span><strong>{number.format(remainingSeconds)}</strong><small>{dictionary.classic.seconds}</small></div>
          <div className="seed-metric"><span>{dictionary.classic.sessionSeed}</span><code>{state.seed}</code></div>
        </aside>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{timerAnnouncement}</p>
      <p className="sr-only" role="status" aria-live="polite">{dictionary.classic.score}: {number.format(state.score)}. {dictionary.classic.combo}: {number.format(state.combo)}.</p>
    </main>
  );
}

function RoundResolution({
  result,
  word,
  gameScore,
  finalRound,
  dictionary,
  number,
  onAdvance,
}: {
  result: ClassicRoundResult;
  word: WordEntry;
  gameScore: number;
  finalRound: boolean;
  dictionary: Dictionary["classic"];
  number: Intl.NumberFormat;
  onAdvance: () => void;
}) {
  const rows = [
    [dictionary.baseScore, result.score.base],
    [dictionary.revealPenalty, -result.score.revealPenalty],
    [dictionary.incorrectPenalty, -result.score.incorrectGuessPenalty],
    [dictionary.timeBonus, result.score.timeBonus],
    [dictionary.comboBonus, result.score.comboBonus],
  ] as const;
  return (
    <section className="resolution-panel" aria-labelledby="round-outcome" aria-live="polite">
      <p className="outcome-label" id="round-outcome" role="status">{outcomeText(result, dictionary)}</p>
      <p className="resolved-answer"><span>{dictionary.correctAnswer}</span><strong>{word.answerDisplay}</strong></p>
      <p className="resolved-clue"><span>{dictionary.clue}</span>{word.clue}</p>
      <dl className="score-breakdown">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value > 0 ? "+" : ""}{number.format(value)}</dd></div>)}
        {result.riskActivated && <div><dt>{dictionary.riskMultiplier}</dt><dd>×{number.format(result.score.riskMultiplier)}</dd></div>}
        <div className="score-total"><dt>{dictionary.roundScore}</dt><dd>{number.format(result.score.total)}</dd></div>
        <div><dt>{dictionary.cumulativeScore}</dt><dd>{number.format(gameScore)}</dd></div>
      </dl>
      <button className="button button-primary resolution-action" onClick={onAdvance}>{finalRound ? dictionary.viewResults : dictionary.nextRound}</button>
    </section>
  );
}

function ClassicSummary({
  state,
  dictionary,
  locale,
  persistenceStatus,
  onNew,
  onReplay,
  onReturn,
}: {
  state: ClassicSessionState;
  dictionary: Dictionary;
  locale: SupportedLocale;
  persistenceStatus: PersistenceStatus;
  onNew: () => void;
  onReplay: () => void;
  onReturn: () => void;
}) {
  const stats = calculateClassicStatistics(state);
  const number = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1 });
  const words = new Map(developmentWords.map((word) => [word.id, word]));
  const items = [
    [dictionary.classic.correctRounds, stats.correctRounds],
    [dictionary.classic.failedRounds, stats.failedRounds],
    [dictionary.classic.timedOutRounds, stats.timedOutRounds],
    [dictionary.classic.averageResponse, `${number.format(stats.averageResponseMs / 1_000)} ${dictionary.classic.seconds}`],
    [dictionary.classic.totalReveals, stats.totalRevealedLetters],
    [dictionary.classic.freezeStatus, stats.freezeUsed ? dictionary.classic.used : dictionary.classic.unused],
    [dictionary.classic.riskAttempts, stats.riskAttempts],
    [dictionary.classic.riskCorrect, stats.riskCorrect],
    [dictionary.classic.bestCombo, stats.bestCombo],
  ] as const;
  return (
    <main className="inner-page shell summary-page">
      <header className="summary-heading">
        <p className="eyebrow"><span aria-hidden="true" />{dictionary.landing.modes.classic.name}</p>
        <h1>{dictionary.classic.summaryTitle}</h1>
        <p>{dictionary.classic.summaryIntro}</p>
        <p className="persistence-status" role="status">{persistenceStatus === "saved" ? dictionary.account.progressSaved : persistenceStatus === "guest" ? dictionary.account.deviceLocal : persistenceStatus === "failed" ? dictionary.account.savingFailed : persistenceStatus === "saving" ? dictionary.account.crossDevice : ""}</p>
        <div className="summary-score"><span>{dictionary.classic.score}</span><strong>{number.format(stats.totalScore)}</strong></div>
      </header>
      <section className="summary-grid" aria-label={dictionary.classic.summaryTitle}>
        {items.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </section>
      <p className="summary-seed"><span>{dictionary.classic.sessionSeed}</span><code>{state.seed}</code></p>
      <section className="round-list" aria-labelledby="round-results-title">
        <h2 id="round-results-title">{dictionary.classic.roundResults}</h2>
        <ol>
          {state.rounds.map((result) => (
            <li key={result.roundNumber}>
              <span>{dictionary.classic.round} {number.format(result.roundNumber)}</span>
              <strong>{words.get(result.wordId)?.answerDisplay}</strong>
              <span>{outcomeText(result, dictionary.classic)}</span>
              <b>{number.format(result.score.total)}</b>
            </li>
          ))}
        </ol>
      </section>
      <div className="summary-actions">
        <button className="button button-primary" onClick={onNew}>{dictionary.classic.newGame}</button>
        <button className="button button-secondary" onClick={onReplay}>{dictionary.classic.replaySeed}</button>
        <button className="button button-secondary" onClick={onReturn}>{dictionary.classic.returnModes}</button>
      </div>
    </main>
  );
}
