-- Preserve all pre-upgrade rows and keep them separate from verified play.
ALTER TABLE "ClassicGameResult" ADD COLUMN "verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "QuickRushGameResult" ADD COLUMN "verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DailyAttempt" ADD COLUMN "verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ProgressionLedgerEntry" ADD COLUMN "verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AchievementUnlock" ADD COLUMN "verified" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "PlaySession" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "language" "Language" NOT NULL,
  "mode" "GameMode" NOT NULL,
  "seed" TEXT NOT NULL,
  "day" DATE,
  "rulesVersion" TEXT NOT NULL,
  "contentVersion" TEXT NOT NULL,
  "state" JSONB NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CHECK (("day" IS NOT NULL) = ("mode" = 'DAILY_CHALLENGE'))
);
CREATE UNIQUE INDEX "PlaySession_userId_language_day_key" ON "PlaySession"("userId", "language", "day");
CREATE INDEX "PlaySession_userId_mode_language_completedAt_idx" ON "PlaySession"("userId", "mode", "language", "completedAt");
