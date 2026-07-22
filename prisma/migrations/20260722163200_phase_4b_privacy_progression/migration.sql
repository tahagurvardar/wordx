-- CreateEnum
CREATE TYPE "ProgressionSourceType" AS ENUM ('CLASSIC', 'QUICK_RUSH', 'DAILY_CHALLENGE');

-- CreateEnum
CREATE TYPE "ProgressionReason" AS ENUM ('CLASSIC_COMPLETION', 'QUICK_RUSH_COMPLETION', 'DAILY_COMPLETION');

-- CreateEnum
CREATE TYPE "AchievementKey" AS ENUM ('FIRST_GAME', 'FIRST_CLASSIC_COMPLETION', 'FIRST_QUICK_RUSH_COMPLETION', 'FIRST_DAILY_COMPLETION', 'DAILY_STREAK_3', 'DAILY_STREAK_7', 'CLASSIC_PERFECT', 'QUICK_RUSH_ALL_WORDS', 'TEN_GAMES_COMPLETED', 'FIFTY_GAMES_COMPLETED');

-- CreateTable
CREATE TABLE "ProgressionLedgerEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceType" "ProgressionSourceType" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "xpAmount" INTEGER NOT NULL,
    "reason" "ProgressionReason" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgressionLedgerEntry_pkey" PRIMARY KEY ("id")
);

-- Enforce the non-negative XP invariant below the application layer.
ALTER TABLE "ProgressionLedgerEntry" ADD CONSTRAINT "ProgressionLedgerEntry_xpAmount_nonnegative" CHECK ("xpAmount" >= 0);

-- CreateTable
CREATE TABLE "AchievementUnlock" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" "AchievementKey" NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AchievementUnlock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProgressionLedgerEntry_userId_sourceType_sourceId_key" ON "ProgressionLedgerEntry"("userId", "sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "ProgressionLedgerEntry_userId_createdAt_idx" ON "ProgressionLedgerEntry"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ProgressionLedgerEntry_sourceType_sourceId_idx" ON "ProgressionLedgerEntry"("sourceType", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "AchievementUnlock_userId_key_key" ON "AchievementUnlock"("userId", "key");

-- CreateIndex
CREATE INDEX "AchievementUnlock_userId_unlockedAt_idx" ON "AchievementUnlock"("userId", "unlockedAt" DESC);

-- CreateIndex
CREATE INDEX "AchievementUnlock_key_idx" ON "AchievementUnlock"("key");

-- AddForeignKey
ALTER TABLE "ProgressionLedgerEntry" ADD CONSTRAINT "ProgressionLedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AchievementUnlock" ADD CONSTRAINT "AchievementUnlock_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
