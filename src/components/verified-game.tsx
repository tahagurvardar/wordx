"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayView } from "@/application/play-service";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SupportedLocale } from "@/domain/types";

export function VerifiedGame({ locale, mode, dictionary, onReturn }: {
  locale: SupportedLocale;
  mode: "CLASSIC" | "QUICK_RUSH";
  dictionary: Dictionary;
  onReturn: () => void;
}) {
  const classic = mode === "CLASSIC";
  const c = dictionary.classic;
  const rush = dictionary.quickRush;
  const tr = locale === "tr";
  const [view, setView] = useState<PlayView | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [guess, setGuess] = useState("");
  const [risk, setRisk] = useState(false);
  const [now, setNow] = useState(0);
  const lock = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const current = useRef<PlayView | null>(null);
  const send = useCallback(async (type: string, answer?: string) => {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError("");
    const state = current.current;
    const body = !state || type === "START" ? { type: "START", locale, mode }
      : type === "RESUME" ? { id: state.id, type }
      : { id: state.id, revision: state.revision, type, guess: answer };
    try {
      const response = await fetch("/api/play", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) {
        setError(response.status === 401 ? dictionary.account.sessionExpired : response.status === 409
          ? (tr ? "Oyun değişti veya süresi doldu." : "This game changed or expired.")
          : dictionary.account.serviceTemporarilyUnavailable);
        return;
      }
      const next: PlayView = await response.json();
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
  }, [locale, mode, dictionary, tr]);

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
  const last = view?.results.at(-1);
  return <main className="inner-page shell classic-shell" data-mode={classic ? "classic" : "rush"}>
    <section className="game-card" aria-busy={pending}>
      <div className="game-kicker">
        <span>{classic ? dictionary.landing.modes.classic.name : rush.title}</span>
        {view && <><span>{view.number} / {view.count}</span><span>{c.score} {view.score}</span>
          {(view.phase === "active" || view.phase === "transitioning") && <span role="timer">
            {seconds <= 10 && "⚠ "}{(view.frozenUntil ?? 0) > now ? c.freezeActive : c.time} {seconds} s
          </span>}</>}
      </div>
      {error ? <div role="alert"><p>{error}</p>
        <button className="button button-primary" onClick={() => void send("RESUME")}>{tr ? "Yeniden bağlan" : "Reconnect"}</button>
        <button className="button" onClick={onReturn}>{c.returnModes}</button>
      </div> : !view ? <p role="status">{tr ? "Yükleniyor…" : "Loading…"}</p> : view.phase === "completed" ? <>
        <h1>{classic ? c.summaryTitle : rush.summaryTitle}</h1>
        <p>{dictionary.account.progressSaved}</p>
        <p>{c.correctRounds} {view.results.filter(x => x.outcome === "correct").length} / {view.results.length}</p>
        <ol>{view.results.map(result => <li key={result.answer}>{result.answer} · {result.score.total} · {(result.responseMs / 1000).toFixed(1)} s</li>)}</ol>
        <button className="button button-primary" onClick={() => void send("START")} disabled={pending}>{classic ? c.newGame : rush.newGame}</button>
        <button className="button" onClick={onReturn}>{c.returnModes}</button>
      </> : view.word ? <>
        <p className="clue-label">{view.word.category} · {view.word.length} {c.letters}</p>
        <h1 className="clue-text">{view.word.clue}</h1>
        <p aria-label={c.maskedStatus}>{view.word.mask.map(letter => letter ?? "＿").join(" ")}</p>
        <form className="answer-form" onSubmit={event => {
          event.preventDefault();
          if (guess.trim() && !risk && !pending) void send("SUBMIT_GUESS", guess);
        }}>
          <label htmlFor="verified-answer">{c.answerLabel}</label>
          <div className="answer-entry">
            <input id="verified-answer" ref={input} lang={locale} autoComplete="off" spellCheck={false}
              maxLength={80} value={guess} onChange={event => setGuess(event.target.value)} disabled={pending || risk} />
            <button className="button button-primary" disabled={pending || risk || !guess.trim()}>{c.submit}</button>
          </div>
        </form>
        <p role="status" className="game-feedback">
          {view.feedback?.kind === "incorrect" && (tr ? "Yanlış. Tekrar dene." : "Incorrect. Try again.")}
          {view.risk && c.riskFeedback}
        </p>
        {risk ? <section role="group" aria-label={c.riskConfirmTitle}>
          <p>{c.riskConfirmBody}</p>
          <button className="button button-primary" disabled={pending} onClick={() => void send("ACTIVATE_RISK")}>{c.riskConfirmAction}</button>
          <button className="button button-secondary" onClick={() => setRisk(false)}>{c.cancel}</button>
        </section> : <div className="action-row">
          {classic ? <>
            <button className="button button-secondary" disabled={pending || view.risk || !view.word.mask.includes(null)} onClick={() => void send("REVEAL")}>{c.reveal}</button>
            <button className="button button-secondary" disabled={pending || !view.canFreeze} onClick={() => void send("FREEZE")}>{c.freeze}</button>
            <button className="button button-secondary" disabled={pending || view.risk} onClick={() => setRisk(true)}>{c.risk}</button>
          </> : <button className="button button-secondary" disabled={pending} onClick={() => void send("SKIP")}>{rush.skip.replace("{seconds}", "1")}</button>}
        </div>}
      </> : last && <>
        <h1>{last.outcome === "correct" ? c.correct : last.outcome === "skipped" ? rush.skipped : last.outcome === "risk_failed" ? c.riskFailed : c.timedOut}</h1>
        <p>{last.answer} · {last.score.total}</p>
        {classic && <button className="button button-primary" disabled={pending} onClick={() => void send("ADVANCE")}>{view.number === view.count ? c.viewResults : c.nextRound}</button>}
      </>}
    </section>
  </main>;
}
