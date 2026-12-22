-- Additive: WordX quotas move out of Better Auth's RateLimit table. Existing rows are
-- left in place and expire through normal retention; open windows restart once.
CREATE TABLE "QuotaBucket" (
  "key" TEXT PRIMARY KEY,
  "count" INTEGER NOT NULL CHECK ("count" >= 1),
  "windowEndsAt" BIGINT NOT NULL
);
CREATE INDEX "QuotaBucket_windowEndsAt_idx" ON "QuotaBucket"("windowEndsAt");
