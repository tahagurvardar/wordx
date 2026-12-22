import type { PrismaClient } from "@prisma/client";
import { RETENTION } from "@/config/retention";

export interface MaintenanceOptions { dryRun: boolean; batchSize: number; now?: Date; }

export class MaintenanceService {
  constructor(private readonly prisma: PrismaClient) {}
  async cleanup(options: MaintenanceOptions) {
    const { batchSize, dryRun } = options;
    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 500 || typeof dryRun !== "boolean") {
      throw new RangeError("Invalid maintenance options");
    }
    const now = options.now ?? new Date();
    const authCutoff = new Date(now.getTime() - RETENTION.expiredAuthRecordsGraceDays * 86_400_000);
    const emailCutoff = new Date(now.getTime() - RETENTION.emailDeliveryEventsDays * 86_400_000);
    const rateLimitCutoff = BigInt(now.getTime() - RETENTION.rateLimitRowsHours * 3_600_000);
    const expired = { expiresAt: { lt: authCutoff } };
    const oldEvent = { receivedAt: { lt: emailCutoff } };
    const inactive = { lastRequest: { lt: rateLimitCutoff } };
    // A quota bucket is only needed until its fixed window closes.
    const closedQuota = { windowEndsAt: { lt: BigInt(now.getTime()) } };
    const page = { orderBy: { id: "asc" }, take: batchSize + 1, select: { id: true } } as const;
    const [sessions, verifications, emailEvents, rateLimits, quotaBuckets] = await Promise.all([
      this.prisma.session.findMany({ ...page, where: expired }),
      this.prisma.verification.findMany({ ...page, where: expired }),
      this.prisma.emailDeliveryEvent.findMany({ ...page, where: oldEvent }),
      this.prisma.rateLimit.findMany({ ...page, where: inactive }),
      this.prisma.quotaBucket.findMany({ orderBy: { key: "asc" }, take: batchSize + 1, select: { key: true }, where: closedQuota }),
    ]);
    const batches = [sessions, verifications, emailEvents, rateLimits, quotaBuckets];
    const hasMore = batches.some(rows => rows.length > batchSize);
    for (const rows of batches) if (rows.length > batchSize) rows.pop();

    // A session or bucket can be refreshed between selection and the transaction.
    const ids = (rows: { id: string }[]) => ({ in: rows.map(row => row.id) });
    if (!dryRun) await this.prisma.$transaction([
      this.prisma.session.deleteMany({ where: { ...expired, id: ids(sessions) } }),
      this.prisma.verification.deleteMany({ where: { ...expired, id: ids(verifications) } }),
      this.prisma.emailDeliveryEvent.deleteMany({ where: { ...oldEvent, id: ids(emailEvents) } }),
      this.prisma.rateLimit.deleteMany({ where: { ...inactive, id: ids(rateLimits) } }),
      this.prisma.quotaBucket.deleteMany({ where: { ...closedQuota, key: { in: quotaBuckets.map(row => row.key) } } }),
    ]);
    return {
      dryRun,
      eligible: {
        sessions: sessions.length, verifications: verifications.length, emailDeliveryEvents: emailEvents.length,
        rateLimits: rateLimits.length, quotaBuckets: quotaBuckets.length,
      },
      hasMore,
    };
  }
}
