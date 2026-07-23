import type { PrismaClient } from "@prisma/client";
import { RETENTION } from "@/config/retention";

export interface MaintenanceOptions { dryRun: boolean; batchSize: number; now?: Date; }

export class MaintenanceService {
  constructor(private readonly prisma: PrismaClient) {}
  async cleanup(options: MaintenanceOptions) {
    const batchSize = Math.max(1, Math.min(options.batchSize, 500));
    const now = options.now ?? new Date();
    const authCutoff = new Date(now.getTime() - RETENTION.expiredAuthRecordsGraceDays * 86_400_000);
    const emailCutoff = new Date(now.getTime() - RETENTION.emailDeliveryEventsDays * 86_400_000);
    const rateLimitCutoff = BigInt(now.getTime() - RETENTION.rateLimitRowsHours * 3_600_000);
    const [sessions, verifications, emailEvents, rateLimits] = await Promise.all([
      this.prisma.session.findMany({ where: { expiresAt: { lt: authCutoff } }, orderBy: { id: "asc" }, take: batchSize, select: { id: true } }),
      this.prisma.verification.findMany({ where: { expiresAt: { lt: authCutoff } }, orderBy: { id: "asc" }, take: batchSize, select: { id: true } }),
      this.prisma.emailDeliveryEvent.findMany({ where: { receivedAt: { lt: emailCutoff } }, orderBy: { id: "asc" }, take: batchSize, select: { id: true } }),
      this.prisma.rateLimit.findMany({ where: { lastRequest: { lt: rateLimitCutoff } }, orderBy: { id: "asc" }, take: batchSize, select: { id: true } }),
    ]);
    if (!options.dryRun) await this.prisma.$transaction([
      this.prisma.session.deleteMany({ where: { id: { in: sessions.map(({ id }) => id) } } }),
      this.prisma.verification.deleteMany({ where: { id: { in: verifications.map(({ id }) => id) } } }),
      this.prisma.emailDeliveryEvent.deleteMany({ where: { id: { in: emailEvents.map(({ id }) => id) } } }),
      this.prisma.rateLimit.deleteMany({ where: { id: { in: rateLimits.map(({ id }) => id) } } }),
    ]);
    return {
      dryRun: options.dryRun,
      eligible: { sessions: sessions.length, verifications: verifications.length, emailDeliveryEvents: emailEvents.length, rateLimits: rateLimits.length },
      hasMore: [sessions, verifications, emailEvents, rateLimits].some((items) => items.length === batchSize),
    };
  }
}
