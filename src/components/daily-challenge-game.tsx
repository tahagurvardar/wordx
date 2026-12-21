"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BrowserDailyProgressRepository } from "@/adapters/browser-daily-progress-repository";
import { GAME_CONFIG } from "@/config/game";
import { validateAnswer } from "@/domain/normalization";
import type { DailyProgressSummary } from "@/domain/repositories";
import type { SupportedLocale } from "@/domain/types";
import type { DailyPublicState } from "@/server/daily/daily-service";
import { getDictionary } from "@/i18n/dictionaries";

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

export function DailyChallengeGame({ locale, meta }: { locale: SupportedLocale; meta: DailyMeta }) {
  const copy = COPY[locale];
  const accountCopy = getDictionary(locale).account;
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

  if (loading && !state) return <main className="inner-page shell classic-shell"><p role="status">{copy.eyebrow}…</p></main>;

  if (!state) {
    return <main className="inner-page shell">
      <header className="page-heading page-heading-wide"><p className="eyebrow"><span aria-hidden="true" />{copy.eyebrow}</p><h1>{copy.title}</h1><p>{copy.intro}</p></header>
      <section className="recovery-panel daily-start" aria-labelledby="daily-start-title">
        <p className="game-kicker"><span>{copy.challenge} #{meta.challengeNumber}</span><span>{meta.date} UTC</span></p>
        <h2 id="daily-start-title">{officialComplete ? copy.completedToday : copy.official}</h2>
        {officialComplete && <p>{copy.completedToday}</p>}
        <div className="quick-start-actions">
          {!officialComplete && <button className="button button-primary" onClick={() => void start("official")}>{copy.start}</button>}
          {officialComplete && <button className="button button-primary" onClick={() => void start("practice")}>{copy.startPractice}</button>}
          <Link className="button button-secondary" href={`/${locale}/play`}>{copy.returnModes}</Link>
        </div>
        {feedback && <p className="game-feedback" role="alert">{feedback}</p>}
      </section>
    </main>;
  }

  if (state.phase === "completed" && state.completion) {
    const completion = state.completion;
    return <main className="inner-page shell">
      <header className="summary-heading"><p className="eyebrow"><span aria-hidden="true" />{state.mode === "official" ? copy.official : copy.practice} · #{state.challengeNumber}</p><h1>{copy.summary}</h1><p>{copy.summaryIntro}</p>{state.mode === "official" && <p className="persistence-status" role="status">{persistence === "saved" ? accountCopy.progressSaved : persistence === "failed" ? accountCopy.savingFailed : accountCopy.deviceLocal}</p>}<div className="summary-score"><span>{copy.score}</span><strong>{completion.score}</strong></div></header>
      <section className="summary-grid" aria-label={copy.summary}>
        <div><span>{copy.correctRounds}</span><strong>{completion.correctRounds} / {state.totalRounds}</strong></div><div><span>{copy.incorrectGuesses}</span><strong>{completion.incorrectGuesses}</strong></div><div><span>{copy.bestCombo}</span><strong>{completion.bestCombo}</strong></div>
        <div><span>{copy.average}</span><strong>{completion.averageCorrectMilliseconds === null ? "—" : `${(completion.averageCorrectMilliseconds / 1_000).toFixed(1)} s`}</strong></div><div><span>{copy.reveals}</span><strong>{completion.revealsUsed}</strong></div><div><span>{copy.streak} / {copy.bestStreak}</span><strong>{progress.currentStreak} / {progress.bestStreak}</strong></div>
      </section>
      <section className="round-list"><h2>{copy.review}</h2><ol>{state.review.map((round) => <li key={round.roundNumber}><span>{copy.round} {round.roundNumber}</span><strong>{round.answer}</strong><span>{round.outcome === "correct" ? copy.correct : copy.timedOut}</span><b>+{round.score}</b></li>)}</ol></section>
      <div className="summary-actions"><button className="button button-primary" onClick={() => void start("practice")}>{copy.startPractice}</button><Link className="button button-secondary" href={`/${locale}/play`}>{copy.returnModes}</Link></div>
    </main>;
  }

  const word = state.word;
  const isResolved = state.phase === "resolved";
  return <main className="classic-page shell">
    <div className="classic-progress"><span style={{ width: `${(state.roundNumber / state.totalRounds) * 100}%` }} /></div>
    <div className="classic-layout"><section className="game-card">
      <p className="game-kicker"><span>{copy.challenge} #{state.challengeNumber} · {state.mode === "official" ? copy.official : copy.practice}</span><span>{copy.round} {state.roundNumber} {copy.of} {state.totalRounds}</span></p>
      {word && <><p className="clue-label">{copy.clue}</p><h1 className="clue-text">{word.clue}</h1><p className="quick-category">{copy.category}: {word.category} · {word.answerLength} {copy.letters}</p><div className="masked-word" aria-label={`${word.answerLength} ${copy.letters}`}>{Array.from({ length: word.answerLength }, (_, index) => <span className={word.revealed?.index === index ? "is-visible" : ""} key={index}>{word.revealed?.index === index ? word.revealed.character : "•"}</span>)}</div></>}
      {!isResolved && <form className="answer-form" onSubmit={submit}><label htmlFor="daily-answer">{copy.answer}</label><div className="answer-entry"><input id="daily-answer" ref={inputRef} value={guess} onChange={(event) => setGuess(event.target.value)} autoComplete="off" placeholder={copy.placeholder} /><button className="button button-primary" disabled={loading}>{copy.submit}</button></div><button className="button button-secondary quick-skip" type="button" disabled={!state.revealAvailable || loading} onClick={() => void request({ operation: "reveal" })}>{state.revealAvailable ? copy.reveal : copy.revealSpent}</button></form>}
      {isResolved && state.resolution && <section className="resolution-panel"><p className="outcome-label">{state.resolution.outcome === "correct" ? copy.correct : copy.timedOut}</p><p className="resolved-answer"><span>{copy.resolved}</span><strong>{state.resolution.answer}</strong></p><dl className="score-breakdown"><div className="score-total"><dt>{copy.score}</dt><dd>+{state.resolution.score.total}</dd></div></dl><button className="button button-primary resolution-action" onClick={() => void request({ operation: "advance" })}>{state.roundNumber === state.totalRounds ? copy.results : copy.next}</button></section>}
      {feedback === copy.unavailable && <button className="button button-secondary" onClick={() => window.location.reload()}>{locale === "tr" ? "Yeniden bağlan" : "Reconnect"}</button>}
      <p className="game-feedback" role="status" aria-live="polite">{feedback || (state.incorrectGuesses > 0 && !isResolved ? copy.incorrect : "")}</p>
    </section><aside className="status-panel" aria-label={copy.eyebrow}><div className="timer-metric"><span>{copy.time}</span><strong>{isResolved ? 0 : remaining}</strong><small>{copy.seconds}</small></div><div><span>{copy.score}</span><strong>{state.score}</strong></div><div><span>{copy.combo}</span><strong>{state.combo}</strong></div><div><span>{copy.incorrectGuesses}</span><strong>{state.incorrectGuesses}</strong></div></aside></div>
    <div className="sr-only" aria-live="assertive">{remaining === 5 || remaining === 10 ? `${remaining} ${copy.seconds}` : ""}</div>
  </main>;
}
