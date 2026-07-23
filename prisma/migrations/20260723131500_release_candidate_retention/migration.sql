-- Support bounded stale rate-limit cleanup without scanning the complete table.
CREATE INDEX "RateLimit_lastRequest_idx" ON "RateLimit"("lastRequest");
