import type { Prisma, PrismaClient } from "@prisma/client";

export class AccountDeletionError extends Error {}

export class AccountLifecycleService {
  constructor(private readonly prisma: PrismaClient, private readonly transactionCheck?: (tx: Prisma.TransactionClient) => Promise<void>) {}

  async deletePermanently(userId: string, email: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.verification.deleteMany({ where: { OR: [{ identifier: email }, { identifier: userId }, { value: userId }] } });
      if (this.transactionCheck) await this.transactionCheck(tx);
      const deleted = await tx.user.deleteMany({ where: { id: userId, email } });
      if (deleted.count !== 1) throw new AccountDeletionError("Account no longer exists.");
    });
  }
}
