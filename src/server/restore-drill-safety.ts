import path from "node:path";

const DRILL_DATABASE = /^wordx_restore_drill_(?:source|target)_\d+_\d+$/;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

export function assertDrillDatabaseName(name: string): void {
  if (!DRILL_DATABASE.test(name)) throw new Error("Unsafe isolated restore-drill database name.");
}

export function assertSafeDrillTarget(url: URL, externalAcknowledgement?: string): void {
  if (!url.username || !url.pathname.slice(1)) throw new Error("Restore-drill database URL must include a user and database.");
  if (!LOCAL_HOSTS.has(url.hostname) && externalAcknowledgement !== "I_UNDERSTAND_ISOLATED_DATABASES") {
    throw new Error("Non-local restore drill requires explicit isolated-database acknowledgement.");
  }
}

export function assertDrillPath(drillRoot: string, target: string): void {
  const root = path.resolve(drillRoot);
  const resolved = path.resolve(target);
  if (resolved === root || !resolved.startsWith(`${root}${path.sep}`)) throw new Error("Unsafe restore-drill filesystem target.");
}
