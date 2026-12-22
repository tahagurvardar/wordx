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
import { formatCopy, getArenaCopy } from "@/i18n/arena";
import { VerifiedGame } from "./verified-game";
import { QuickRushGame } from "@/components/quick-rush-game";
import { Countdown, FirstGameTip, GameHud, LetterTiles, ResultHero, RoundReview, StatGrid } from "./ui/game";
import { Icon } from "./ui/icons";
import { ModeCard } from "./ui/mode-card";
import { usePracticeResult } from "./ui/practice";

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
  expanded = false,
  publicAccountsEnabled = true,
}: {
  dictionary: Dictionary;
  locale: SupportedLocale;
  signedIn?: boolean;
  expanded?: boolean;
  publicAccountsEnabled?: boolean;
}) {
  const [state, dispatch] = useReducer(
    (current: ClassicSessionState, action: Parameters<typeof transitionClassic>[1]) =>
      transitionClassic(current, action, developmentWords),
    createIdleClassicState(locale),
  );
  const serverPlay = signedIn || expanded;
  const [official, setOfficial] = useState<"CLASSIC" | "QUICK_RUSH" | null>(null);
  const [guess, setGuess] = useState("");
  const [riskConfirmation, setRiskConfirmation] = useState(false);
  const [showQuickRush, setShowQuickRush] = useState(false);
  const [autoStartRush, setAutoStartRush] = useState(false);
  const copy = getArenaCopy(locale);
  const [ignoreStoredSession, setIgnoreStoredSession] = useState(false);
  const [persistenceStatus, setPersistenceStatus] = useState<PersistenceStatus>("idle");
  const persistedSnapshotRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const initialSeedRef = useRef<string | null>(null);
  const startGameRef = useRef<(() => void) | null>(null);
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
    const params = new URLSearchParams(window.location.search);
    initialSeedRef.current = params.get("seed");
    // Hub links (?start=classic|rush) open a mode in one action. A genuine saved
    // Classic game still gets its resume prompt first.
    const start = params.get("start");
    if (start !== "classic" && start !== "rush") return;
    params.delete("start");
    window.history.replaceState(null, "", window.location.pathname + (params.size ? `?${params}` : ""));
    const timer = window.setTimeout(() => {
      if (start === "rush") {
        if (serverPlay) setOfficial("QUICK_RUSH");
        else { setAutoStartRush(true); setShowQuickRush(true); }
      } else if (serverPlay) setOfficial("CLASSIC");
      else if (!sessionStorage.getItem(storageKey)) startGameRef.current?.();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [serverPlay, storageKey]);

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

  useEffect(() => { startGameRef.current = () => startGame(); });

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

  if (official) return <VerifiedGame guest={!signedIn} locale={locale} mode={official} dictionary={dictionary} onReturn={() => setOfficial(null)} />;

  if (showQuickRush && state.phase === "idle") {
    return (
      <QuickRushGame
        dictionary={dictionary}
        locale={locale}
        publicAccountsEnabled={publicAccountsEnabled}
        autoStart={autoStartRush}
        onReturn={() => { setAutoStartRush(false); setShowQuickRush(false); }}
        onPlayClassic={() => { setAutoStartRush(false); setShowQuickRush(false); startGame(); }}
      />
    );
  }

  if (!signedIn && recovery && !ignoreStoredSession && state.phase === "idle") {
    return (
      <main className="inner-page shell classic-shell" data-mode="classic">
        <section className="recovery-panel" role="dialog" aria-labelledby="recovery-title">
          <p className="eyebrow"><Icon name="refresh" size={16} />{dictionary.landing.modes.classic.name}</p>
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
            <button className="button button-secondary" onClick={() => {
              if (!expanded) return startGame();
              sessionStorage.removeItem(storageKey);
              setIgnoreStoredSession(true);
              setOfficial("CLASSIC");
            }}>
              {dictionary.classic.discardAction}
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (state.phase === "idle") {
    const details = (items: readonly string[]) => <ul className="mode-details">{items.map((detail) => <li key={detail}>{detail}</li>)}</ul>;
    return (
      <main className="inner-page shell play-select">
        <header className="page-heading">
          <p className="eyebrow"><span className="eyebrow-rule" aria-hidden="true" />{dictionary.play.eyebrow}</p>
          <h1>{dictionary.play.title}</h1>
          <p>{dictionary.play.intro}</p>
        </header>
        <div className="mode-grid">
          <ModeCard
            mode="classic" index={1} headingLevel={2} name={dictionary.landing.modes.classic.name} pace={copy.hub.classicPace}
            facts={formatCopy(copy.hub.classicFacts, { rounds: GAME_CONFIG.classic.rounds, seconds: GAME_CONFIG.classic.roundSeconds })}
            summary={dictionary.play.classicDescription} status={details(dictionary.play.classicDetails)}
            action={<button className="button button-mode" onClick={() => serverPlay ? setOfficial("CLASSIC") : startGame()}><Icon name="play" size={16} />{dictionary.play.startClassic}</button>}
          />
          <ModeCard
            mode="rush" index={2} headingLevel={2} name={dictionary.landing.modes.quickRush.name} pace={copy.hub.rushPace}
            facts={formatCopy(copy.hub.rushFacts, { seconds: GAME_CONFIG.quickRush.sessionSeconds })}
            summary={dictionary.play.quickRushDescription} status={details(dictionary.play.quickRushDetails)}
            action={<button className="button button-mode" onClick={() => serverPlay ? setOfficial("QUICK_RUSH") : setShowQuickRush(true)}><Icon name="bolt" size={16} />{dictionary.play.startQuickRush}</button>}
          />
          <ModeCard
            mode="daily" index={3} headingLevel={2} name={dictionary.landing.modes.daily.name} pace={copy.hub.dailyPace}
            facts={formatCopy(copy.hub.dailyFacts, { rounds: GAME_CONFIG.daily.rounds, seconds: GAME_CONFIG.daily.roundSeconds })}
            summary={dictionary.play.dailyDescription} status={details(dictionary.play.dailyDetails)}
            action={<Link className="button button-mode" href={`/${locale}/daily`}><Icon name="sun" size={16} />{dictionary.play.startDaily}</Link>}
          />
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
        recordId={signedIn ? null : sessionStorage.getItem(`${storageKey}:completion-id`) ?? state.seed}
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
  const roundNumber = state.currentRoundIndex + 1;

  return (
    <main className={`game-page shell${riskActive ? " is-risk" : ""}${isFrozen ? " is-frozen" : ""}`} data-mode="classic">
      <GameHud
        mode="classic"
        modeLabel={dictionary.landing.modes.classic.name}
        badge={copy.hud.guestPractice}
        progress={{
          label: formatCopy(copy.hud.roundOf, { n: number.format(roundNumber), total: number.format(GAME_CONFIG.classic.rounds) }),
          ariaLabel: `${dictionary.classic.round} ${roundNumber} ${dictionary.classic.of} ${GAME_CONFIG.classic.rounds}`,
          value: roundNumber,
          max: GAME_CONFIG.classic.rounds,
        }}
        timer={<Countdown seconds={number.format(remainingSeconds)} label={dictionary.classic.time} unit={dictionary.classic.seconds}
          low={!isResolved && remainingSeconds <= 10} lowLabel={copy.hud.timeLow} frozen={isFrozen} frozenLabel={copy.hud.frozen} />}
        score={{ label: dictionary.classic.score, value: number.format(state.score) }}
      >
        <div className="hud-combo"><span className="hud-label">{dictionary.classic.combo}</span><strong>×{number.format(state.combo)}</strong></div>
      </GameHud>
      <section className="game-card" aria-labelledby="clue-heading">
        {riskActive && <p className="risk-banner"><Icon name="risk" size={18} /><strong className="risk-badge">{dictionary.classic.riskMode}</strong></p>}
        <div className="clue-panel">
          <p className="clue-label" id="clue-heading">{dictionary.classic.clue}</p>
          <h1 className="clue-text">{currentWord.clue}</h1>
          <p className="answer-length">{dictionary.classic.answerLength}: <strong>{number.format(characters.length)} {dictionary.classic.letters}</strong></p>
          <LetterTiles
            label={formatMessage(dictionary.classic.maskedStatus, { revealed: revealed.size, total: characters.length })}
            letters={characters.map((character, index) => ({ character, visible: revealed.has(index) || isResolved }))}
          />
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
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              lang={locale}
              disabled={inputDisabled}
              aria-invalid={invalidFeedback || undefined}
              aria-describedby={feedback ? "classic-feedback" : undefined}
            />
            <button className="button button-primary" type="submit" disabled={inputDisabled || guess.trim().length === 0}>{dictionary.classic.submit}</button>
          </div>
        </form>
        <div className="mechanic-actions action-bar">
          <button className="button button-tool" disabled={inputDisabled || riskActive || allRevealed} onClick={() => dispatch({ type: "REVEAL", nowMs: Date.now() })}><Icon name="eye" size={18} />{dictionary.classic.reveal}</button>
          <button className="button button-tool" disabled={inputDisabled || state.freezeUsed} onClick={() => dispatch({ type: "FREEZE", nowMs: Date.now() })}><Icon name="snow" size={18} />{dictionary.classic.freeze}</button>
          <button className="button button-tool risk-button" disabled={inputDisabled || riskActive} onClick={() => setRiskConfirmation(true)}><Icon name="risk" size={18} />{dictionary.classic.risk}</button>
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
            <h2 id="risk-confirm-title"><Icon name="risk" size={18} />{dictionary.classic.riskConfirmTitle}</h2>
            <p>{dictionary.classic.riskConfirmBody}</p>
            <div className="action-row">
              <button className="button risk-button" onClick={() => { dispatch({ type: "ACTIVATE_RISK", nowMs: Date.now() }); setRiskConfirmation(false); }}>{dictionary.classic.riskConfirmAction}</button>
              <button className="button button-secondary" onClick={() => setRiskConfirmation(false)}>{dictionary.classic.cancel}</button>
            </div>
          </section>
        )}
        <p id="classic-feedback" className="game-feedback" role="status" aria-live="polite" data-kind={state.feedback?.kind}>{feedback}</p>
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
      <FirstGameTip id="classic" label={copy.tips.label} text={copy.tips.classic} dismissLabel={copy.tips.dismiss} />
      <details className="session-details">
        <summary>{copy.hud.sessionDetails}</summary>
        <p className="seed-metric"><span>{dictionary.classic.sessionSeed}</span><code>{state.seed}</code></p>
      </details>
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
  const success = result.outcome === "correct";
  return (
    <section className="resolution-panel" data-success={success || undefined} aria-labelledby="round-outcome" aria-live="polite">
      <p className="outcome-label" id="round-outcome" role="status"><Icon name={success ? "check" : "cross"} size={16} />{outcomeText(result, dictionary)}</p>
      <p className="resolved-answer"><span>{dictionary.correctAnswer}</span><strong>{word.answerDisplay}</strong></p>
      <p className="resolved-clue"><span>{dictionary.clue}</span>{word.clue}</p>
      <dl className="score-breakdown">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value > 0 ? "+" : ""}{number.format(value)}</dd></div>)}
        {result.riskActivated && <div><dt>{dictionary.riskMultiplier}</dt><dd>×{number.format(result.score.riskMultiplier)}</dd></div>}
        <div className="score-total"><dt>{dictionary.roundScore}</dt><dd>{number.format(result.score.total)}</dd></div>
        <div><dt>{dictionary.cumulativeScore}</dt><dd>{number.format(gameScore)}</dd></div>
      </dl>
      <button className="button button-primary resolution-action" onClick={onAdvance}>{finalRound ? dictionary.viewResults : dictionary.nextRound}<Icon name="arrow" size={18} /></button>
    </section>
  );
}

function ClassicSummary({
  state,
  dictionary,
  locale,
  persistenceStatus,
  recordId,
  onNew,
  onReplay,
  onReturn,
}: {
  state: ClassicSessionState;
  dictionary: Dictionary;
  locale: SupportedLocale;
  persistenceStatus: PersistenceStatus;
  recordId: string | null;
  onNew: () => void;
  onReplay: () => void;
  onReturn: () => void;
}) {
  const stats = calculateClassicStatistics(state);
  const copy = getArenaCopy(locale);
  const number = useMemo(() => new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1 }), [locale]);
  const record = useMemo(() => recordId ? {
    id: `classic:${recordId}`, mode: "classic" as const, locale, score: stats.totalScore,
    correct: stats.correctRounds, total: state.rounds.length, completedAt: new Date().toISOString(),
  } : null, [locale, recordId, state.rounds.length, stats.correctRounds, stats.totalScore]);
  const comparison = usePracticeResult(record, copy, number.format);
  const words = new Map(developmentWords.map((word) => [word.id, word]));
  const items = [
    [dictionary.classic.correctRounds, `${stats.correctRounds} / ${state.rounds.length}`],
    [dictionary.classic.failedRounds, stats.failedRounds],
    [dictionary.classic.timedOutRounds, stats.timedOutRounds],
    [dictionary.classic.averageResponse, `${number.format(stats.averageResponseMs / 1_000)} ${dictionary.classic.seconds}`],
    [dictionary.classic.totalReveals, stats.totalRevealedLetters],
    [dictionary.classic.freezeStatus, stats.freezeUsed ? dictionary.classic.used : dictionary.classic.unused],
    [dictionary.classic.riskAttempts, stats.riskAttempts],
    [dictionary.classic.riskCorrect, stats.riskCorrect],
    [dictionary.classic.bestCombo, stats.bestCombo],
  ] as const;
  const status = persistenceStatus === "saved" ? dictionary.account.progressSaved : persistenceStatus === "guest" ? dictionary.account.deviceLocal : persistenceStatus === "failed" ? dictionary.account.savingFailed : persistenceStatus === "saving" ? dictionary.account.crossDevice : "";
  return (
    <main className="inner-page shell summary-page" data-mode="classic">
      <ResultHero
        mode="classic"
        eyebrow={dictionary.landing.modes.classic.name}
        title={dictionary.classic.summaryTitle}
        intro={dictionary.classic.summaryIntro}
        scoreLabel={dictionary.classic.score}
        score={number.format(stats.totalScore)}
        status={<p className="persistence-status" role="status">{status}</p>}
        comparison={comparison}
      />
      <div className="summary-actions">
        <button className="button button-primary" onClick={onNew}><Icon name="play" size={16} />{dictionary.classic.newGame}</button>
        <button className="button button-secondary" onClick={onReplay}>{dictionary.classic.replaySeed}</button>
        <button className="button button-ghost" onClick={onReturn}>{dictionary.classic.returnModes}</button>
      </div>
      <StatGrid label={dictionary.classic.summaryTitle} items={items} />
      <p className="summary-seed"><span>{dictionary.classic.sessionSeed}</span><code>{state.seed}</code></p>
      <RoundReview
        id="round-results-title"
        title={dictionary.classic.roundResults}
        rows={state.rounds.map((result) => ({
          key: result.roundNumber,
          label: `${dictionary.classic.round} ${number.format(result.roundNumber)}`,
          answer: words.get(result.wordId)?.answerDisplay,
          outcome: outcomeText(result, dictionary.classic),
          success: result.outcome === "correct",
          score: number.format(result.score.total),
        }))}
      />
    </main>
  );
}
