"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayView } from "@/application/play-service";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";
import { formatCopy, getArenaCopy } from "@/i18n/arena";
import { Countdown, GameHud, LetterTiles, ResultHero, RoundReview, StatGrid } from "./ui/game";
import { usePracticeResult } from "./ui/practice";
import { validateAnswer } from "@/domain/normalization";
import { Icon } from "./ui/icons";

export function VerifiedGame({ locale, mode, dictionary, onReturn, guest = false }: {
  guest?: boolean;
  locale: SupportedLocale;
  mode: "CLASSIC" | "QUICK_RUSH";
  dictionary: Dictionary;
  onReturn: () => void;
}) {
  const classic = mode === "CLASSIC";
  const c = dictionary.classic;
  const rush = dictionary.quickRush;
  const tr = locale === "tr";
  const copy = getArenaCopy(locale);
  const [view, setView] = useState<PlayView | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [guess, setGuess] = useState("");
  const [risk, setRisk] = useState(false);
  const [now, setNow] = useState(0);
  const lock = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const current = useRef<PlayView | null>(null);
  const storageKey = `wordx:practice-v2:${locale}:${mode}`;
  const continuation = useRef<string | undefined>(undefined);
  const send = useCallback(async (type: string, answer?: string) => {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError("");
    const state = current.current;
    const command = !state || type === "START" ? { type: "START", locale, mode }
      : type === "RESUME" ? { id: state.id, type }
      : { id: state.id, revision: state.revision, type, guess: answer };
    try {
      let body: unknown = command;
      if (guest) {
        let saved: { token: string; id: string } | null = null;
        if (!state && type === "START") {
          try { saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null"); } catch { /* storage unavailable */ }
        }
        body = saved ? { command: { type: "RESUME", id: saved.id }, token: saved.token }
          : { command, token: command.type === "START" ? undefined : continuation.current };
      }
      const response = await fetch(guest ? "/api/practice" : "/api/play", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) {
        if (guest && response.status === 409) {
          try { sessionStorage.removeItem(storageKey); } catch { /* storage unavailable */ }
          current.current = null;
        }
        setError(response.status === 401 ? dictionary.account.sessionExpired : response.status === 409
          ? (tr ? "Oyun değişti veya süresi doldu." : "This game changed or expired.")
          : dictionary.account.serviceTemporarilyUnavailable);
        return;
      }
      const next: PlayView & { token?: string } = await response.json();
      if (guest) {
        continuation.current = next.token;
        try {
          if (next.token) sessionStorage.setItem(storageKey, JSON.stringify({ id: next.id, token: next.token }));
          else sessionStorage.removeItem(storageKey);
        } catch { /* The live session can continue without browser storage. */ }
      }
      current.current = next;
      setView(next);
      setNow(next.nowMs);
      setGuess("");
      setRisk(false);
    } catch {
      setError(dictionary.account.serviceTemporarilyUnavailable);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }, [locale, mode, dictionary, tr, guest, storageKey]);

  useEffect(() => {
    const controller = new AbortController();
    // Subscribe only after mount settles, including Strict Mode's test remount.
    queueMicrotask(() => { if (!controller.signal.aborted) void send("START"); });
    return () => controller.abort();
  }, [send]);
  useEffect(() => {
    if (!view || error || pending || !["active", "transitioning"].includes(view.phase)) return;
    const start = performance.now();
    const due = Math.min(view.transitionUntil ?? Infinity, view.deadline ?? Infinity);
    const timer = window.setInterval(() => {
      const time = view.nowMs + performance.now() - start;
      setNow(time);
      if (time >= due) void send("RESUME");
    }, 100);
    return () => clearInterval(timer);
  }, [view, pending, error, send]);
  useEffect(() => {
    if (!risk && !pending && !error && view?.phase === "active") input.current?.focus();
  }, [view, pending, risk, error]);

  const seconds = Math.max(0, Math.ceil(((view?.deadline ?? 0) - Math.max(now, view?.frozenUntil ?? 0)) / 1000));
  const frozen = (view?.frozenUntil ?? 0) > now;
  const last = view?.results.at(-1);
  const arenaMode = classic ? "classic" : "rush";
  const modeName = classic ? dictionary.landing.modes.classic.name : dictionary.landing.modes.quickRush.name;
  const badge = guest ? copy.hud.guestPractice : copy.hud.verified;
  const comparison = usePracticeResult(guest && view?.phase === "completed" ? {
    id: arenaMode + ":" + view.id, mode: arenaMode, locale, score: view.score,
    correct: view.results.filter(r => r.outcome === "correct").length,
    total: view.results.length, completedAt: new Date(view.nowMs).toISOString(),
  } : null, copy, String);
  const timed = view && (view.phase === "active" || view.phase === "transitioning");
  return <main className="game-page shell" data-mode={arenaMode}>
    {view && view.phase !== "completed" && <GameHud
      mode={arenaMode}
      modeLabel={modeName}
      badge={badge}
      progress={classic
        ? { label: formatCopy(copy.hud.roundOf, { n: view.number, total: view.count }), value: view.number, max: view.count }
        : { label: formatCopy(copy.hud.word, { n: view.number }), value: 0, max: 1, indeterminate: true }}
      timer={timed ? <div role="timer" aria-live="off"><Countdown seconds={String(seconds)} label={c.time} unit={c.seconds}
        low={seconds <= 10} lowLabel={copy.hud.timeLow} frozen={frozen} frozenLabel={copy.hud.frozen} /></div> : undefined}
      score={{ label: c.score, value: String(view.score) }}
    />}
    <section className="game-card" aria-busy={pending}>
      {error ? <div className="error-panel" role="alert">
        <p><Icon name="warning" size={18} />{error}</p>
        <div className="action-row">
          <button className="button button-primary" onClick={() => void send("RESUME")}><Icon name="refresh" size={16} />{copy.hud.reconnect}</button>
          <button className="button button-ghost" onClick={onReturn}>{c.returnModes}</button>
        </div>
      </div> : !view ? <p className="loading-line" role="status"><Icon name={classic ? "book" : "bolt"} size={18} />{copy.hud.loading}</p> : view.phase === "completed" ? <>
        <ResultHero
          mode={arenaMode}
          eyebrow={`${modeName} · ${badge}`}
          title={classic ? c.summaryTitle : rush.summaryTitle}
          intro={guest ? copy.practice.note : copy.results.verifiedNote}
          scoreLabel={c.score}
          score={String(view.score)}
          status={<p className="persistence-status" role="status">{guest ? comparison?.text : dictionary.account.progressSaved}</p>}
        />
        <div className="summary-actions">
          <button className="button button-primary" onClick={() => void send("START")} disabled={pending}><Icon name={classic ? "play" : "bolt"} size={16} />{classic ? c.newGame : rush.newGame}</button>
          <button className="button button-ghost" onClick={onReturn}>{c.returnModes}</button>
        </div>
        <StatGrid label={c.summaryTitle} items={[[c.correctRounds, `${view.results.filter(x => x.outcome === "correct").length} / ${view.results.length}`]]} />
        <RoundReview id="verified-review-title" title={classic ? c.roundResults : rush.wordResults} rows={view.results.map((result, index) => ({
          key: `${index}-${result.answer}`,
          label: classic ? `${c.round} ${index + 1}` : `${rush.wordProgress} ${index + 1}`,
          answer: result.answer,
          outcome: `${result.outcome === "correct" ? c.correct : result.outcome === "skipped" ? rush.skipped : result.outcome === "risk_failed" ? c.riskFailed : c.timedOut} · ${(result.responseMs / 1000).toFixed(1)} s`,
          success: result.outcome === "correct",
          score: String(result.score.total),
        }))} />
      </> : view.word ? <>
        {view.risk && <p className="risk-banner"><Icon name="risk" size={18} /><strong className="risk-badge">{c.riskMode}</strong></p>}
        <div className="clue-panel">
          <p className="clue-label">{view.word.category} · {view.word.length} {c.letters}</p>
          <h1 className="clue-text">{view.word.clue}</h1>
          <LetterTiles label={formatCopy(c.maskedStatus, { revealed: view.word.mask.filter(letter => letter !== null).length, total: view.word.length })}
            letters={view.word.mask.map(letter => ({ character: letter, visible: letter !== null }))} />
        </div>
        <form className="answer-form" onSubmit={event => {
          event.preventDefault();
          if (validateAnswer(guess, locale).valid && !risk && !pending) void send("SUBMIT_GUESS", guess);
        }}>
          <label htmlFor="verified-answer">{c.answerLabel}</label>
          <div className="answer-entry">
            <input id="verified-answer" ref={input} lang={locale} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="send"
              maxLength={80} value={guess} onChange={event => setGuess(event.target.value)} disabled={pending || risk} />
            <button className="button button-primary" disabled={pending || risk || !validateAnswer(guess, locale).valid}>{c.submit}</button>
          </div>
        </form>
        <p role="status" className="game-feedback">
          {view.feedback?.kind === "incorrect" && (tr ? "Yanlış. Tekrar dene." : "Incorrect. Try again.")}
          {view.risk && c.riskFeedback}
        </p>
        {risk ? <section className="risk-confirmation" role="group" aria-label={c.riskConfirmTitle}>
          <h2><Icon name="risk" size={18} />{c.riskConfirmTitle}</h2>
          <p>{c.riskConfirmBody}</p>
          <div className="action-row">
            <button className="button risk-button" disabled={pending} onClick={() => void send("ACTIVATE_RISK")}>{c.riskConfirmAction}</button>
            <button className="button button-secondary" onClick={() => setRisk(false)}>{c.cancel}</button>
          </div>
        </section> : <div className="mechanic-actions action-bar">
          {classic ? <>
            <button className="button button-tool" disabled={pending || view.risk || !view.word.mask.includes(null)} onClick={() => void send("REVEAL")}><Icon name="eye" size={18} />{c.reveal}</button>
            <button className="button button-tool" disabled={pending || !view.canFreeze} onClick={() => void send("FREEZE")}><Icon name="snow" size={18} />{c.freeze}</button>
            <button className="button button-tool risk-button" disabled={pending || view.risk} onClick={() => setRisk(true)}><Icon name="risk" size={18} />{c.risk}</button>
          </> : <button className="button button-tool quick-skip" disabled={pending} onClick={() => void send("SKIP")}><Icon name="skip" size={18} />{rush.skip.replace("{seconds}", "1")}</button>}
        </div>}
      </> : last && <section className="resolution-panel" data-success={last.outcome === "correct" || undefined}>
        <p className="outcome-label"><Icon name={last.outcome === "correct" ? "check" : "cross"} size={16} />{last.outcome === "correct" ? c.correct : last.outcome === "skipped" ? rush.skipped : last.outcome === "risk_failed" ? c.riskFailed : c.timedOut}</p>
        <p className="resolved-answer"><span>{c.correctAnswer}</span><strong>{last.answer}</strong></p>
        <dl className="score-breakdown"><div className="score-total"><dt>{c.roundScore}</dt><dd>{last.score.total}</dd></div></dl>
        {classic && <button className="button button-primary resolution-action" disabled={pending} onClick={() => void send("ADVANCE")}>{view.number === view.count ? c.viewResults : c.nextRound}<Icon name="arrow" size={18} /></button>}
      </section>}
    </section>
  </main>;
}
