-- CreateEnum
CREATE TYPE "Language" AS ENUM ('TR', 'EN');

-- CreateEnum
CREATE TYPE "GameMode" AS ENUM ('CLASSIC', 'QUICK_RUSH', 'DAILY_CHALLENGE');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('DRAFT', 'REVIEW', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "DailyAttemptSource" AS ENUM ('SERVER_PLAY', 'GUEST_IMPORT');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "preferredLocale" "Language",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimit" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "lastRequest" BIGINT NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WordEntry" (
    "id" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "answerDisplay" TEXT NOT NULL,
    "answerNormalized" TEXT NOT NULL,
    "clue" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "difficulty" "Difficulty" NOT NULL,
    "publicationStatus" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WordEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameSession" (
    "id" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "mode" "GameMode" NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "seed" TEXT NOT NULL,
    "guestReference" TEXT,
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "scoreBreakdown" JSONB,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "dailyChallengeId" TEXT,

    CONSTRAINT "GameSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameRound" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "difficultyAtPlay" "Difficulty" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "allottedMs" INTEGER NOT NULL,
    "remainingMs" INTEGER,
    "revealedIndices" INTEGER[],
    "freezeUsed" BOOLEAN NOT NULL DEFAULT false,
    "riskAnswerUsed" BOOLEAN NOT NULL DEFAULT false,
    "correct" BOOLEAN,
    "baseScore" INTEGER NOT NULL DEFAULT 0,
    "revealPenalty" INTEGER NOT NULL DEFAULT 0,
    "incorrectGuessPenalty" INTEGER NOT NULL DEFAULT 0,
    "timeBonus" INTEGER NOT NULL DEFAULT 0,
    "comboBonus" INTEGER NOT NULL DEFAULT 0,
    "riskMultiplierBasisPoints" INTEGER NOT NULL DEFAULT 10000,
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "scoreBreakdown" JSONB,

    CONSTRAINT "GameRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuessAttempt" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "guessDisplay" TEXT NOT NULL,
    "guessNormalized" TEXT,
    "valid" BOOLEAN NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "riskAnswer" BOOLEAN NOT NULL DEFAULT false,
    "penaltyPoints" INTEGER NOT NULL DEFAULT 0,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "elapsedMs" INTEGER NOT NULL,

    CONSTRAINT "GuessAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyChallenge" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "language" "Language" NOT NULL,
    "challengeNumber" INTEGER NOT NULL,
    "rulesVersion" TEXT NOT NULL,
    "contentVersion" TEXT NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyChallengeWord" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "DailyChallengeWord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassicGameResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "seed" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "correctCount" INTEGER NOT NULL,
    "timedOutCount" INTEGER NOT NULL,
    "failedRiskCount" INTEGER NOT NULL,
    "incorrectCount" INTEGER NOT NULL,
    "revealCount" INTEGER NOT NULL,
    "freezeUsed" BOOLEAN NOT NULL,
    "riskAttemptCount" INTEGER NOT NULL,
    "riskCorrectCount" INTEGER NOT NULL,
    "bestCombo" INTEGER NOT NULL,
    "rulesVersion" TEXT NOT NULL,
    "contentVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassicGameResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassicRoundResult" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "wordId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "responseMs" INTEGER NOT NULL,
    "remainingSeconds" INTEGER NOT NULL,
    "incorrectGuesses" INTEGER NOT NULL,
    "revealedIndices" INTEGER[],
    "freezeUsed" BOOLEAN NOT NULL,
    "riskActivated" BOOLEAN NOT NULL,
    "riskCorrect" BOOLEAN NOT NULL,
    "comboAfter" INTEGER NOT NULL,
    "baseScore" INTEGER NOT NULL,
    "revealPenalty" INTEGER NOT NULL,
    "incorrectPenalty" INTEGER NOT NULL,
    "timeBonus" INTEGER NOT NULL,
    "comboBonus" INTEGER NOT NULL,
    "riskMultiplierBps" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,

    CONSTRAINT "ClassicRoundResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuickRushGameResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "seed" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "completionReason" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "correctCount" INTEGER NOT NULL,
    "skippedCount" INTEGER NOT NULL,
    "timedOutCount" INTEGER NOT NULL,
    "incorrectCount" INTEGER NOT NULL,
    "fastestCorrectMs" INTEGER,
    "averageCorrectMs" INTEGER,
    "bestStreak" INTEGER NOT NULL,
    "rulesVersion" TEXT NOT NULL,
    "contentVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuickRushGameResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuickRushWordResult" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "wordId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "responseMs" INTEGER NOT NULL,
    "incorrectAttempts" INTEGER NOT NULL,
    "penaltySeconds" INTEGER NOT NULL,
    "baseScore" INTEGER NOT NULL,
    "speedBonus" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,

    CONSTRAINT "QuickRushWordResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "language" "Language" NOT NULL,
    "challengeNumber" INTEGER NOT NULL,
    "challengeVersion" TEXT NOT NULL,
    "rulesVersion" TEXT NOT NULL,
    "contentVersion" TEXT NOT NULL,
    "source" "DailyAttemptSource" NOT NULL,
    "score" INTEGER NOT NULL,
    "correctCount" INTEGER NOT NULL,
    "timedOutCount" INTEGER NOT NULL,
    "incorrectCount" INTEGER NOT NULL,
    "revealCount" INTEGER NOT NULL,
    "revealRound" INTEGER,
    "bestCombo" INTEGER NOT NULL,
    "averageCorrectMs" INTEGER,
    "completedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyAttemptRound" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "wordId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "responseMs" INTEGER NOT NULL,
    "incorrectGuesses" INTEGER NOT NULL,
    "revealUsed" BOOLEAN NOT NULL,
    "baseScore" INTEGER NOT NULL,
    "revealPenalty" INTEGER NOT NULL,
    "incorrectPenalty" INTEGER NOT NULL,
    "timeBonus" INTEGER NOT NULL,
    "comboBonus" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,

    CONSTRAINT "DailyAttemptRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentReport" (
    "id" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "language" "Language" NOT NULL,
    "reasonCode" TEXT NOT NULL,
    "details" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "resolution" TEXT,

    CONSTRAINT "ContentReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_providerId_accountId_key" ON "Account"("providerId", "accountId");

-- CreateIndex
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");

-- CreateIndex
CREATE INDEX "Verification_expiresAt_idx" ON "Verification"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "RateLimit_key_key" ON "RateLimit"("key");

-- CreateIndex
CREATE INDEX "WordEntry_language_publicationStatus_active_idx" ON "WordEntry"("language", "publicationStatus", "active");

-- CreateIndex
CREATE INDEX "WordEntry_category_difficulty_idx" ON "WordEntry"("category", "difficulty");

-- CreateIndex
CREATE UNIQUE INDEX "WordEntry_language_answerNormalized_key" ON "WordEntry"("language", "answerNormalized");

-- CreateIndex
CREATE INDEX "GameSession_mode_status_startedAt_idx" ON "GameSession"("mode", "status", "startedAt");

-- CreateIndex
CREATE INDEX "GameSession_seed_idx" ON "GameSession"("seed");

-- CreateIndex
CREATE INDEX "GameRound_wordId_idx" ON "GameRound"("wordId");

-- CreateIndex
CREATE UNIQUE INDEX "GameRound_sessionId_roundNumber_key" ON "GameRound"("sessionId", "roundNumber");

-- CreateIndex
CREATE UNIQUE INDEX "GameRound_sessionId_wordId_key" ON "GameRound"("sessionId", "wordId");

-- CreateIndex
CREATE INDEX "GuessAttempt_roundId_submittedAt_idx" ON "GuessAttempt"("roundId", "submittedAt");

-- CreateIndex
CREATE INDEX "DailyChallenge_status_date_idx" ON "DailyChallenge"("status", "date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallenge_date_language_key" ON "DailyChallenge"("date", "language");

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallenge_language_challengeNumber_key" ON "DailyChallenge"("language", "challengeNumber");

-- CreateIndex
CREATE INDEX "DailyChallengeWord_wordId_idx" ON "DailyChallengeWord"("wordId");

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallengeWord_challengeId_position_key" ON "DailyChallengeWord"("challengeId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallengeWord_challengeId_wordId_key" ON "DailyChallengeWord"("challengeId", "wordId");

-- CreateIndex
CREATE INDEX "ClassicGameResult_userId_completedAt_idx" ON "ClassicGameResult"("userId", "completedAt" DESC);

-- CreateIndex
CREATE INDEX "ClassicGameResult_userId_language_completedAt_idx" ON "ClassicGameResult"("userId", "language", "completedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ClassicGameResult_userId_idempotencyKey_key" ON "ClassicGameResult"("userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "ClassicRoundResult_wordId_idx" ON "ClassicRoundResult"("wordId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassicRoundResult_gameId_position_key" ON "ClassicRoundResult"("gameId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ClassicRoundResult_gameId_wordId_key" ON "ClassicRoundResult"("gameId", "wordId");

-- CreateIndex
CREATE INDEX "QuickRushGameResult_userId_completedAt_idx" ON "QuickRushGameResult"("userId", "completedAt" DESC);

-- CreateIndex
CREATE INDEX "QuickRushGameResult_userId_language_completedAt_idx" ON "QuickRushGameResult"("userId", "language", "completedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "QuickRushGameResult_userId_idempotencyKey_key" ON "QuickRushGameResult"("userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "QuickRushWordResult_wordId_idx" ON "QuickRushWordResult"("wordId");

-- CreateIndex
CREATE UNIQUE INDEX "QuickRushWordResult_gameId_position_key" ON "QuickRushWordResult"("gameId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "QuickRushWordResult_gameId_wordId_key" ON "QuickRushWordResult"("gameId", "wordId");

-- CreateIndex
CREATE INDEX "DailyAttempt_userId_completedAt_idx" ON "DailyAttempt"("userId", "completedAt" DESC);

-- CreateIndex
CREATE INDEX "DailyAttempt_userId_language_date_idx" ON "DailyAttempt"("userId", "language", "date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "DailyAttempt_userId_date_language_challengeVersion_key" ON "DailyAttempt"("userId", "date", "language", "challengeVersion");

-- CreateIndex
CREATE UNIQUE INDEX "DailyAttempt_userId_idempotencyKey_key" ON "DailyAttempt"("userId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "DailyAttemptRound_wordId_idx" ON "DailyAttemptRound"("wordId");

-- CreateIndex
CREATE UNIQUE INDEX "DailyAttemptRound_attemptId_position_key" ON "DailyAttemptRound"("attemptId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "DailyAttemptRound_attemptId_wordId_key" ON "DailyAttemptRound"("attemptId", "wordId");

-- CreateIndex
CREATE INDEX "ContentReport_status_createdAt_idx" ON "ContentReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ContentReport_wordId_idx" ON "ContentReport"("wordId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameSession" ADD CONSTRAINT "GameSession_dailyChallengeId_fkey" FOREIGN KEY ("dailyChallengeId") REFERENCES "DailyChallenge"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameRound" ADD CONSTRAINT "GameRound_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "GameSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameRound" ADD CONSTRAINT "GameRound_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "WordEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuessAttempt" ADD CONSTRAINT "GuessAttempt_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "GameRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyChallengeWord" ADD CONSTRAINT "DailyChallengeWord_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "DailyChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyChallengeWord" ADD CONSTRAINT "DailyChallengeWord_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "WordEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassicGameResult" ADD CONSTRAINT "ClassicGameResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassicRoundResult" ADD CONSTRAINT "ClassicRoundResult_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "ClassicGameResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickRushGameResult" ADD CONSTRAINT "QuickRushGameResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuickRushWordResult" ADD CONSTRAINT "QuickRushWordResult_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "QuickRushGameResult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyAttempt" ADD CONSTRAINT "DailyAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyAttemptRound" ADD CONSTRAINT "DailyAttemptRound_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "DailyAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentReport" ADD CONSTRAINT "ContentReport_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "WordEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
