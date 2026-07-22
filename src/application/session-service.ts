import type { PrismaClient } from "@prisma/client";

function deviceSummary(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const browser = /Edg\//.test(userAgent) ? "Edge" : /Chrome\//.test(userAgent) ? "Chrome" : /Firefox\//.test(userAgent) ? "Firefox" : /Safari\//.test(userAgent) ? "Safari" : "Browser";
  const platform = /Windows/.test(userAgent) ? "Windows" : /Android/.test(userAgent) ? "Android" : /iPhone|iPad/.test(userAgent) ? "iOS" : /Macintosh/.test(userAgent) ? "macOS" : /Linux/.test(userAgent) ? "Linux" : null;
  return platform ? `${browser} · ${platform}` : browser;
}

export class SessionService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.session.findMany({ where: { userId, expiresAt: { gt: new Date() } }, orderBy: { updatedAt: "desc" },
      select: { id: true, createdAt: true, updatedAt: true, expiresAt: true, userAgent: true } });
    return sessions.map((session) => ({ id: session.id, current: session.id === currentSessionId, createdAt: session.createdAt.toISOString(),
      updatedAt: session.updatedAt.toISOString(), expiresAt: session.expiresAt.toISOString(), deviceSummary: deviceSummary(session.userAgent) }));
  }
}
