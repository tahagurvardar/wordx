"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BrowserDailyProgressRepository } from "@/adapters/browser-daily-progress-repository";
import { GAME_CONFIG } from "@/config/game";
import { validateAnswer } from "@/domain/normalization";
import type { DailyProgressSummary } from "@/domain/repositories";
import type { SupportedLocale } from "@/domain/types";
import type { DailyPublicState } from "@/server/daily/daily-service";
import { getArenaCopy } from "@/i18n/arena";
import { Countdown, FirstGameTip, GameHud, LetterTiles, ResultHero, RoundReview, StatGrid } from "./ui/game";
import { Icon } from "./ui/icons";
import { DailyStatus } from "./ui/mode-card";
import { usePracticeResult } from "./ui/practice";

const COPY = {
  en: {
    eyebrow: "Daily Challenge", title: "Five words. One shared day.", intro: "Everyone receives the same five words for the UTC day. You have 25 seconds per round and one Reveal for the whole challenge.",
    challenge: "Challenge", official: "Official attempt", practice: "Practice", start: "Start official attempt", startPractice: "Play Practice", completedToday: "Today's official attempt is complete on this browser.",
    round: "Round", of: "of", score: "Score", combo: "Combo", time: "Time", seconds: "seconds", clue: "Clue", category: "Category", letters: "letters", answer: "Your answer", placeholder: "Type one word", submit: "Submit answer", reveal: "Reveal one letter", revealSpent: "The challenge Reveal has been used.",
    incorrect: "Not correct. Keep trying; the round remains active.", invalid: "Enter one word using letters only.", correct: "Correct", timedOut: "Time expired", resolved: "Answer", next: "Next round", results: "View results", unavailable: "Daily Challenge is temporarily unavailable. Try again.",
    summary: "Daily complete", summaryIntro: "Your five-round challenge is complete.", correctRounds: "Correct rounds", incorrectGuesses: "Incorrect guesses", bestCombo: "Best combo", average: "Average correct time", reveals: "Reveals used", streak: "Current streak", bestStreak: "Best streak", review: "Round review", returnModes: "Return to modes",
  },
  tr: {
    eyebrow: "Günlük Görev", title: "Beş kelime. Tek ortak gün.", intro: "Herkes UTC günü için aynı beş kelimeyi alır. Her tur 25 saniye ve tüm görevde tek Harf Açma hakkın var.",
    challenge: "Görev", official: "Resmî deneme", practice: "Alıştırma", start: "Resmî denemeyi başlat", startPractice: "Alıştırma oyna", completedToday: "Bugünün resmî denemesi bu tarayıcıda tamamlandı.",
    round: "Tur", of: "/", score: "Puan", combo: "Seri", time: "Süre", seconds: "saniye", clue: "İpucu", category: "Kategori", letters: "harf", answer: "Yanıtın", placeholder: "Tek kelime yaz", submit: "Yanıtı gönder", reveal: "Bir harf aç", revealSpent: "Görevin Harf Açma hakkı kullanıldı.",
    incorrect: "Yanlış. Denemeye devam et; tur hâlâ etkin.", invalid: "Yalnızca harflerden oluşan tek kelime yaz.", correct: "Doğru", timedOut: "Süre doldu", resolved: "Yanıt", next: "Sonraki tur", results: "Sonuçları gör", unavailable: "Günlük Görev geçici olarak kullanılamıyor. Yeniden dene.",
    summary: "Günlük görev tamamlandı", summaryIntro: "Beş turluk görevin tamamlandı.", correctRounds: "Doğru turlar", incorrectGuesses: "Yanlış denemeler", bestCombo: "En iyi seri", average: "Ortalama doğru süresi", reveals: "Açılan harf", streak: "Güncel seri", bestStreak: "En iyi günlük seri", review: "Tur özeti", returnModes: "Modlara dön",
  },
} as const;

interface DailyMeta { date: string; challengeNumber: number }

// Only these three account strings are needed; passing them avoids shipping both full dictionaries.
export interface DailyAccountCopy { progressSaved: string; savingFailed: string; deviceLocal: string }

export function DailyChallengeGame({ locale, meta, accountCopy }: { locale: SupportedLocale; meta: DailyMeta; accountCopy: DailyAccountCopy }) {
  const copy = COPY[locale];
  const arena = getArenaCopy(locale);
  const number = useMemo(() => new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", { maximumFractionDigits: 1 }), [locale]);
  const progressRepository = useMemo(() => new BrowserDailyProgressRepository(), []);
  const [state, setState] = useState<DailyPublicState | null>(null);
  const [progress, setProgress] = useState<DailyProgressSummary>({ currentStreak: 0, bestStreak: 0, completions: [] });
  const [officialComplete, setOfficialComplete] = useState(false);
  const [guess, setGuess] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(true);
  const [persistence, setPersistence] = useState<"guest" | "saved" | "failed">("guest");
  const [remaining, setRemaining] = useState<number>(GAME_CONFIG.daily.roundSeconds);
  const savedCompletion = useRef<string | null>(null);
  const expiredDeadline = useRef<number | null>(null);
  const cursor = useRef<{ attempt: string; revision: number } | null>(null);
  const busy = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const request = useCallback(async (body?: Record<string, unknown>) => {
    if (busy.current) return null;
    busy.current = true;
    setLoading(true);
    try {
      const options: RequestInit = body
        ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...(body.operation === "start" ? {} : cursor.current), ...body, locale }) }
        : {};
      const response = await fetch(body ? "/api/daily" : `/api/daily?locale=${locale}`, options);
      const payload = await response.json() as { attempt?: string; revision?: number; state?: DailyPublicState | null; error?: string; officialComplete?: boolean; persistence?: "guest" | "saved" | "failed"; progress?: DailyProgressSummary | null };
      if (!response.ok) throw new Error(payload.error ?? "DAILY_UNAVAILABLE");
      cursor.current = payload.attempt && payload.revision !== undefined
        ? { attempt: payload.attempt, revision: payload.revision } : null;
      if (payload.persistence === "saved") setOfficialComplete(Boolean(payload.officialComplete));
      if (payload.persistence) setPersistence(payload.persistence);
      if (payload.officialComplete) setOfficialComplete(true);
      if (payload.progress) setProgress(payload.progress);
      setState(payload.state ?? null);
      return payload.state ?? null;
    } catch {
      setFeedback(copy.unavailable);
      return null;
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [copy.unavailable, locale]);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      Promise.all([progressRepository.read(locale), progressRepository.hasOfficialCompletion(locale, meta.date)]).then(async ([summary, completed]) => {
        if (!live) return;
        setProgress(summary);
        setOfficialComplete((current) => current || completed);
        await request();
      });
    }, 0);
    return () => { live = false; window.clearTimeout(timer); };
  }, [locale, meta.date, progressRepository, request]);

  useEffect(() => {
    if (!state?.completion || state.mode !== "official" || persistence !== "guest" || savedCompletion.current === state.date) return;
    savedCompletion.current = state.date;
    progressRepository.save(state.completion).then((summary) => {
      setProgress(summary);
      setOfficialComplete(true);
    }).catch(() => setFeedback(copy.unavailable));
  }, [copy.unavailable, persistence, progressRepository, state]);

  useEffect(() => {
    if (state?.phase !== "active" || !state.deadline) return;
    expiredDeadline.current = null;
    const update = () => setRemaining(Math.max(0, Math.ceil((state.deadline! - Date.now()) / 1_000)));
    update();
    const timer = window.setInterval(update, 200);
    return () => window.clearInterval(timer);
  }, [state?.deadline, state?.phase]);

  useEffect(() => {
    if (state?.phase !== "active" || !state.deadline || remaining > 0 || expiredDeadline.current === state.deadline) return;
    expiredDeadline.current = state.deadline;
    void request({ operation: "expire" });
  }, [remaining, request, state]);

  useEffect(() => {
    if (!loading && state?.phase === "active") inputRef.current?.focus();
  }, [state?.phase, state?.roundNumber, loading]);

  // Guest results join the local practice history once per date and mode.
  const completion = state?.phase === "completed" ? state.completion : null;
  const practiceRecord = useMemo(() => completion && state && persistence === "guest" ? {
    id: `daily:${locale}:${state.date}:${state.mode}`, mode: "daily" as const, locale, score: completion.score,
    correct: completion.correctRounds, total: state.totalRounds, completedAt: completion.completedAt,
  } : null, [completion, locale, persistence, state]);
  const comparison = usePracticeResult(practiceRecord, arena, number.format);

  const start = async (mode: "official" | "practice") => {
    setFeedback(""); setGuess("");
    await request({ operation: "start", mode });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateAnswer(guess, locale);
    if (!validation.valid) { setFeedback(copy.invalid); return; }
    const incorrectBefore = state?.incorrectGuesses ?? 0;
    const next = await request({ operation: "submit", guess });
    if (!next) return;
    setFeedback(next.phase === "active" && next.incorrectGuesses > incorrectBefore ? copy.incorrect : "");
    setGuess("");
  };

  const intro = <section className="mode-intro">
    <p className="eyebrow"><Icon name="sun" size={16} />{copy.eyebrow}</p>
    <h1>{copy.title}</h1>
    <p>{copy.intro}</p>
  </section>;

  // The heading paints immediately; only the attempt panel waits for the server.
  if (loading && !state) return <main className="inner-page shell daily-page" data-mode="daily">
    {intro}
    <section className="recovery-panel daily-start daily-pending"><p className="loading-line" role="status"><Icon name="sun" size={18} />{arena.hud.loading}</p></section>
  </main>;

  if (!state) {
    return <main className="inner-page shell daily-page" data-mode="daily">
      {intro}
      <section className="recovery-panel daily-start" aria-labelledby="daily-start-title">

        <p className="game-kicker"><span>{copy.challenge} #{meta.challengeNumber}</span><span>{meta.date} UTC</span></p>
        <h2 id="daily-start-title">{officialComplete ? copy.completedToday : copy.official}</h2>
        {officialComplete && <p>{copy.completedToday}</p>}
        <div className="quick-start-actions">
          {!officialComplete && <button className="button button-primary button-large" onClick={() => void start("official")}><Icon name="sun" size={18} />{copy.start}</button>}
          {officialComplete && <button className="button button-primary" onClick={() => void start("practice")}>{copy.startPractice}</button>}
          <Link className="button button-ghost" href={`/${locale}/play`}>{copy.returnModes}</Link>
        </div>
        {feedback && <p className="game-feedback" role="alert">{feedback}</p>}
      </section>
      <DailyStatus locale={locale} copy={arena} />
    </main>;
  }

  if (state.phase === "completed" && state.completion) {
    const completion = state.completion;
    return <main className="inner-page shell summary-page" data-mode="daily">
      <ResultHero
        mode="daily"
        eyebrow={`${state.mode === "official" ? copy.official : copy.practice} · #${state.challengeNumber}`}
        title={copy.summary}
        intro={copy.summaryIntro}
        scoreLabel={copy.score}
        score={number.format(completion.score)}
        status={state.mode === "official" ? <p className="persistence-status" role="status">{persistence === "saved" ? accountCopy.progressSaved : persistence === "failed" ? accountCopy.savingFailed : accountCopy.deviceLocal}</p> : undefined}
        comparison={comparison}
      />
      <div className="summary-actions"><button className="button button-primary" onClick={() => void start("practice")}>{copy.startPractice}</button><Link className="button button-ghost" href={`/${locale}/play`}>{copy.returnModes}</Link></div>
      <StatGrid label={copy.summary} items={[
        [copy.correctRounds, `${completion.correctRounds} / ${state.totalRounds}`],
        [copy.incorrectGuesses, completion.incorrectGuesses],
        [copy.bestCombo, completion.bestCombo],
        [copy.average, completion.averageCorrectMilliseconds === null ? "—" : `${number.format(completion.averageCorrectMilliseconds / 1_000)} s`],
        [copy.reveals, completion.revealsUsed],
        [`${copy.streak} / ${copy.bestStreak}`, `${progress.currentStreak} / ${progress.bestStreak}`],
      ]} />
      <RoundReview id="daily-review-title" title={copy.review} rows={state.review.map((round) => ({
        key: round.roundNumber,
        label: `${copy.round} ${round.roundNumber}`,
        answer: round.answer,
        outcome: round.outcome === "correct" ? copy.correct : copy.timedOut,
        success: round.outcome === "correct",
        score: `+${number.format(round.score)}`,
      }))} />
      <DailyStatus locale={locale} copy={arena} />
    </main>;
  }

  const word = state.word;
  const isResolved = state.phase === "resolved";
  const seconds = isResolved ? 0 : remaining;
  return <main className="game-page shell" data-mode="daily">
    <GameHud
      mode="daily"
      modeLabel={`${copy.challenge} #${state.challengeNumber}`}
      badge={state.mode === "official" ? arena.hud.official : arena.hud.practice}
      progress={{ label: `${copy.round} ${state.roundNumber} ${copy.of} ${state.totalRounds}`, value: state.roundNumber, max: state.totalRounds }}
      timer={<Countdown seconds={number.format(seconds)} label={copy.time} unit={copy.seconds} low={!isResolved && seconds <= 10} lowLabel={arena.hud.timeLow} />}
      score={{ label: copy.score, value: number.format(state.score) }}
    >
      <div className="hud-combo"><span className="hud-label">{copy.combo}</span><strong>×{number.format(state.combo)}</strong></div>
    </GameHud>
    <section className="game-card">
      {word && <div className="clue-panel">
        <p className="clue-label">{copy.clue}</p>
        <h1 className="clue-text">{word.clue}</h1>
        <p className="quick-category">{copy.category}: {word.category} · {word.answerLength} {copy.letters}</p>
        <LetterTiles label={`${word.answerLength} ${copy.letters}`} letters={Array.from({ length: word.answerLength }, (_, index) => ({
          character: word.revealed?.index === index ? word.revealed.character : null,
          visible: word.revealed?.index === index,
        }))} />
      </div>}
      {!isResolved && <form className="answer-form" onSubmit={submit}>
        <label htmlFor="daily-answer">{copy.answer}</label>
        <div className="answer-entry">
          <input id="daily-answer" ref={inputRef} value={guess} onChange={(event) => setGuess(event.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="send" lang={locale} placeholder={copy.placeholder} />
          <button className="button button-primary" disabled={loading}>{copy.submit}</button>
        </div>
        <div className="action-bar">
          <button className="button button-tool quick-skip" type="button" disabled={!state.revealAvailable || loading} onClick={() => void request({ operation: "reveal" })}><Icon name="eye" size={18} />{state.revealAvailable ? copy.reveal : copy.revealSpent}</button>
        </div>
      </form>}
      {isResolved && state.resolution && <section className="resolution-panel" data-success={state.resolution.outcome === "correct" || undefined}>
        <p className="outcome-label"><Icon name={state.resolution.outcome === "correct" ? "check" : "cross"} size={16} />{state.resolution.outcome === "correct" ? copy.correct : copy.timedOut}</p>
        <p className="resolved-answer"><span>{copy.resolved}</span><strong>{state.resolution.answer}</strong></p>
        <dl className="score-breakdown"><div className="score-total"><dt>{copy.score}</dt><dd>+{number.format(state.resolution.score.total)}</dd></div></dl>
        <button className="button button-primary resolution-action" onClick={() => void request({ operation: "advance" })}>{state.roundNumber === state.totalRounds ? copy.results : copy.next}<Icon name="arrow" size={18} /></button>
      </section>}
      {feedback === copy.unavailable && <button className="button button-secondary" onClick={() => window.location.reload()}><Icon name="refresh" size={16} />{arena.hud.reconnect}</button>}
      <p className="game-feedback" role="status" aria-live="polite">{feedback || (state.incorrectGuesses > 0 && !isResolved ? copy.incorrect : "")}</p>
    </section>
    <FirstGameTip id="daily" label={arena.tips.label} text={arena.tips.daily} dismissLabel={arena.tips.dismiss} />
    <div className="sr-only" aria-live="assertive">{remaining === 5 || remaining === 10 ? `${remaining} ${copy.seconds}` : ""}</div>
  </main>;
}
