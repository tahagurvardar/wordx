-- Phase 4C stores only minimal, signed-provider delivery metadata.
CREATE TABLE "EmailDeliveryEvent" (
    "id" TEXT NOT NULL,
    "providerEventId" TEXT NOT NULL,
    "providerMessageId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "purpose" TEXT,
    "userId" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sanitizedFailureCategory" TEXT,
    CONSTRAINT "EmailDeliveryEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EmailDeliveryEvent_providerEventId_key" ON "EmailDeliveryEvent"("providerEventId");
CREATE INDEX "EmailDeliveryEvent_providerMessageId_idx" ON "EmailDeliveryEvent"("providerMessageId");
CREATE INDEX "EmailDeliveryEvent_eventType_occurredAt_idx" ON "EmailDeliveryEvent"("eventType", "occurredAt" DESC);
CREATE INDEX "EmailDeliveryEvent_receivedAt_idx" ON "EmailDeliveryEvent"("receivedAt");
CREATE INDEX "EmailDeliveryEvent_userId_receivedAt_idx" ON "EmailDeliveryEvent"("userId", "receivedAt" DESC);

ALTER TABLE "EmailDeliveryEvent" ADD CONSTRAINT "EmailDeliveryEvent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
