import { GAME_CONFIG } from "@/config/game";
import { dailySelectionConfig, resolveDailyPack, type ContentPreview } from "@/content/pack-registry";
import { selectDailyWords, utcDateKey } from "@/domain/daily-selection";
import type { DailyCompletionRecord, DailyRoundProgress, DailyWordEntry, WordContentRepository } from "@/domain/repositories";
import { answersMatch, validateAnswer } from "@/domain/normalization";
import { calculateBaseScore, calculateRoundScore } from "@/domain/scoring";
import type { ScoreBreakdown, SupportedLocale } from "@/domain/types";
import type { DailySession } from "@/server/daily/session-signing";

export type DailyClock = () => Date;

export class DailyServiceError extends Error {
  constructor(public readonly code: "INVALID_GUESS" | "INVALID_STATE" | "SESSION_EXPIRED" | "CONTENT_UNAVAILABLE", message: string) {
    super(message);
    this.name = "DailyServiceError";
  }
}

export interface DailyPublicWord {
  clue: string;
  category: string;
  difficulty: DailyWordEntry["difficulty"];
  answerLength: number;
  revealed: { index: number; character: string } | null;
}

export interface DailyPublicState {
  locale: SupportedLocale;
  mode: "official" | "practice";
  date: string;
  challengeNumber: number;
  rulesVersion: string;
  contentVersion: string;
  phase: DailySession["phase"];
  roundNumber: number;
  totalRounds: number;
  score: number;
  combo: number;
  bestCombo: number;
  revealAvailable: boolean;
  incorrectGuesses: number;
  deadline: number | null;
  word: DailyPublicWord | null;
  resolution: { outcome: DailyRoundProgress["outcome"]; answer: string; score: ScoreBreakdown } | null;
  completion: DailyCompletionRecord | null;
  review: readonly { roundNumber: number; answer: string; outcome: DailyRoundProgress["outcome"]; score: number }[];
}

export class DailyService {
  constructor(
    private readonly words: WordContentRepository,
    private readonly clock: DailyClock = () => new Date(),
    private readonly preview: ContentPreview | null = null,
  ) {}

  async start(locale: SupportedLocale, mode: "official" | "practice", existing?: DailySession | null) {
    const now = this.clock();
    const date = utcDateKey(now);
    if (existing && existing.locale === locale && existing.date === date && existing.mode === mode) {
      return this.resume(existing);
    }
    const config = dailySelectionConfig(now, this.preview);
    const pool = await this.words.listActive(locale, config.contentVersion);
    const selection = selectDailyWords(pool, locale, now, config);
    const time = now.getTime();
    const session: DailySession = {
      schemaVersion: 1,
      locale,
      mode,
      date: selection.date,
      challengeNumber: selection.challengeNumber,
      rulesVersion: selection.rulesVersion,
      contentVersion: selection.contentVersion,
      wordIds: [...selection.wordIds],
      currentIndex: 0,
      phase: "active",
      roundStartedAt: time,
      deadline: time + GAME_CONFIG.daily.roundSeconds * 1_000,
      revealedIndex: null,
      revealConsumed: false,
      currentIncorrectGuesses: 0,
      score: 0,
      combo: 0,
      bestCombo: 0,
      results: [],
    };
    return { session, state: await this.toPublic(session) };
  }

  async resume(session: DailySession) {
    this.assertCurrent(session);
    const next = session.phase === "active" && this.clock().getTime() >= session.deadline
      ? await this.resolveTimedOut(session)
      : session;
    return { session: next, state: await this.toPublic(next) };
  }

  async submit(session: DailySession, guess: string) {
    this.assertCurrent(session);
    if (session.phase !== "active") throw new DailyServiceError("INVALID_STATE", "Round is not accepting guesses.");
    if (this.clock().getTime() >= session.deadline) {
      const next = await this.resolveTimedOut(session);
      return { session: next, state: await this.toPublic(next) };
    }
    const validation = validateAnswer(guess, session.locale);
    if (!validation.valid) throw new DailyServiceError("INVALID_GUESS", "Guess must be one valid word.");
    const word = await this.currentWord(session);
    if (!answersMatch(guess, word.answerDisplay, session.locale)) {
      const next = { ...session, currentIncorrectGuesses: session.currentIncorrectGuesses + 1 };
      return { session: next, state: await this.toPublic(next) };
    }

    const now = this.clock().getTime();
    const combo = session.combo + 1;
    const remainingSeconds = Math.max(0, Math.ceil((session.deadline - now) / 1_000));
    const score = calculateRoundScore({
      baseScore: calculateBaseScore([...word.answerNormalized].length, word.difficulty),
      revealedLetters: session.revealedIndex === null ? 0 : 1,
      incorrectGuesses: session.currentIncorrectGuesses,
      remainingSeconds,
      totalSeconds: GAME_CONFIG.daily.roundSeconds,
      comboStreak: combo,
      riskAnswer: false,
      correct: true,
    });
    const result = this.result(session, "correct", now, score);
    const next: DailySession = {
      ...session,
      phase: "resolved",
      score: session.score + score.total,
      combo,
      bestCombo: Math.max(session.bestCombo, combo),
      results: [...session.results, result],
    };
    return { session: next, state: await this.toPublic(next) };
  }

  async reveal(session: DailySession) {
    this.assertCurrent(session);
    if (session.phase !== "active" || session.revealConsumed) {
      throw new DailyServiceError("INVALID_STATE", "Reveal is not available.");
    }
    if (this.clock().getTime() >= session.deadline) {
      const next = await this.resolveTimedOut(session);
      return { session: next, state: await this.toPublic(next) };
    }
    const word = await this.currentWord(session);
    const letters = [...word.answerDisplay];
    const revealedIndex = Math.floor(letters.length / 2);
    const next: DailySession = { ...session, revealConsumed: true, revealedIndex };
    return { session: next, state: await this.toPublic(next) };
  }

  async expire(session: DailySession) {
    this.assertCurrent(session);
    if (session.phase !== "active") throw new DailyServiceError("INVALID_STATE", "Round is not active.");
    if (this.clock().getTime() < session.deadline) throw new DailyServiceError("INVALID_STATE", "Round timer has not expired.");
    const next = await this.resolveTimedOut(session);
    return { session: next, state: await this.toPublic(next) };
  }

  async advance(session: DailySession) {
    this.assertCurrent(session);
    if (session.phase !== "resolved") throw new DailyServiceError("INVALID_STATE", "Resolve the current round first.");
    if (session.results.length >= GAME_CONFIG.daily.rounds) {
      const next: DailySession = { ...session, phase: "completed" };
      return { session: next, state: await this.toPublic(next) };
    }
    const time = this.clock().getTime();
    const next: DailySession = {
      ...session,
      currentIndex: session.currentIndex + 1,
      phase: "active",
      roundStartedAt: time,
      deadline: time + GAME_CONFIG.daily.roundSeconds * 1_000,
      revealedIndex: null,
      currentIncorrectGuesses: 0,
    };
    return { session: next, state: await this.toPublic(next) };
  }

  private assertCurrent(session: DailySession) {
    if (session.date !== utcDateKey(this.clock())) throw new DailyServiceError("SESSION_EXPIRED", "Daily session belongs to another UTC date.");
    if (session.rulesVersion !== GAME_CONFIG.daily.rulesVersion || session.contentVersion !== resolveDailyPack(new Date(`${session.date}T00:00:00.000Z`), this.preview).version) {
      throw new DailyServiceError("SESSION_EXPIRED", "Daily session version is no longer current.");
    }
  }

  private async currentWord(session: DailySession): Promise<DailyWordEntry> {
    const [word] = await this.words.getByIds([session.wordIds[session.currentIndex]], session.contentVersion);
    if (!word) throw new DailyServiceError("CONTENT_UNAVAILABLE", "Daily word is unavailable.");
    return word;
  }

  private result(session: DailySession, outcome: DailyRoundProgress["outcome"], now: number, score: ScoreBreakdown): DailyRoundProgress {
    return {
      wordId: session.wordIds[session.currentIndex],
      outcome,
      responseMilliseconds: Math.max(0, Math.min(now - session.roundStartedAt, GAME_CONFIG.daily.roundSeconds * 1_000)),
      incorrectGuesses: session.currentIncorrectGuesses,
      revealUsed: session.revealedIndex !== null,
      score,
    };
  }

  private async resolveTimedOut(session: DailySession): Promise<DailySession> {
    const emptyScore = calculateRoundScore({
      baseScore: 0,
      revealedLetters: session.revealedIndex === null ? 0 : 1,
      incorrectGuesses: session.currentIncorrectGuesses,
      remainingSeconds: 0,
      totalSeconds: GAME_CONFIG.daily.roundSeconds,
      comboStreak: 0,
      riskAnswer: false,
      correct: false,
    });
    return {
      ...session,
      phase: "resolved",
      combo: 0,
      results: [...session.results, this.result(session, "timed-out", this.clock().getTime(), emptyScore)],
    };
  }

  private completion(session: DailySession): DailyCompletionRecord {
    const correct = session.results.filter((result) => result.outcome === "correct");
    const responseTotal = correct.reduce((total, result) => total + result.responseMilliseconds, 0);
    const revealIndex = session.results.findIndex((result) => result.revealUsed);
    return {
      schemaVersion: 1,
      locale: session.locale,
      date: session.date,
      challengeNumber: session.challengeNumber,
      score: session.score,
      correctRounds: correct.length,
      timedOutRounds: session.results.length - correct.length,
      incorrectGuesses: session.results.reduce((total, result) => total + result.incorrectGuesses, 0),
      revealsUsed: revealIndex >= 0 ? 1 : 0,
      revealRound: revealIndex >= 0 ? revealIndex + 1 : null,
      bestCombo: session.bestCombo,
      averageCorrectMilliseconds: correct.length ? Math.round(responseTotal / correct.length) : null,
      completedAt: this.clock().toISOString(),
      rulesVersion: session.rulesVersion,
      contentVersion: session.contentVersion,
      rounds: session.results,
    };
  }

  private async toPublic(session: DailySession): Promise<DailyPublicState> {
    const allWords = await this.words.getByIds(session.wordIds, session.contentVersion);
    if (allWords.length !== GAME_CONFIG.daily.rounds) throw new DailyServiceError("CONTENT_UNAVAILABLE", "Daily content is incomplete.");
    const byId = new Map(allWords.map((word) => [word.id, word]));
    const word = byId.get(session.wordIds[session.currentIndex]);
    if (!word) throw new DailyServiceError("CONTENT_UNAVAILABLE", "Daily word is unavailable.");
    const currentResult = session.results[session.currentIndex];
    const letters = [...word.answerDisplay];
    return {
      locale: session.locale,
      mode: session.mode,
      date: session.date,
      challengeNumber: session.challengeNumber,
      rulesVersion: session.rulesVersion,
      contentVersion: session.contentVersion,
      phase: session.phase,
      roundNumber: session.currentIndex + 1,
      totalRounds: GAME_CONFIG.daily.rounds,
      score: session.score,
      combo: session.combo,
      bestCombo: session.bestCombo,
      revealAvailable: !session.revealConsumed && session.phase === "active",
      incorrectGuesses: session.currentIncorrectGuesses,
      deadline: session.phase === "active" ? session.deadline : null,
      word: session.phase === "completed" ? null : {
        clue: word.clue,
        category: word.category,
        difficulty: word.difficulty,
        answerLength: letters.length,
        revealed: session.revealedIndex === null ? null : { index: session.revealedIndex, character: letters[session.revealedIndex] },
      },
      resolution: session.phase === "resolved" && currentResult
        ? { outcome: currentResult.outcome, answer: word.answerDisplay, score: currentResult.score }
        : null,
      completion: session.phase === "completed" ? this.completion(session) : null,
      review: session.phase === "completed"
        ? session.results.map((result, index) => ({
            roundNumber: index + 1,
            answer: byId.get(result.wordId)?.answerDisplay ?? "",
            outcome: result.outcome,
            score: result.score.total,
          }))
        : [],
    };
  }
}
