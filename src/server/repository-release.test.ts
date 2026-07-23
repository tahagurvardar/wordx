import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("release repository metadata", () => {
  it("keeps package and lockfile versions aligned with the Node 22 engine", () => {
    const packageJson = JSON.parse(readFileSync(path.resolve("package.json"), "utf8")) as {
      version: string;
      engines?: { node?: string };
      scripts?: Record<string, string>;
    };
    const lockfile = JSON.parse(readFileSync(path.resolve("package-lock.json"), "utf8")) as { version: string; packages?: Record<string, { version?: string }> };
    expect(packageJson.version).toBe("1.0.0");
    expect(lockfile.version).toBe(packageJson.version);
    expect(lockfile.packages?.[""]?.version).toBe(packageJson.version);
    expect(packageJson.engines?.node).toBe("22.x");
    expect(packageJson.scripts?.["release:check:full"]).toBe("node scripts/release-check-full.mjs");
  });

  it("keeps local README links resolvable", () => {
    const readme = readFileSync(path.resolve("README.md"), "utf8");
    const links = [...readme.matchAll(/\]\((?!https?:|#)([^)]+)\)/g)].map((match) => match[1]!.split("#")[0]!).filter(Boolean);
    expect(links.length).toBeGreaterThan(0);
    expect(links.filter((link) => !existsSync(path.resolve(link)))).toEqual([]);
  });

  it("runs the progression smoke test only through isolated PostgreSQL", () => {
    const fullCheck = readFileSync(path.resolve("scripts/release-check-full.ts"), "utf8");
    const bootstrap = readFileSync(path.resolve("scripts/release-check-full.mjs"), "utf8");
    expect(fullCheck).toContain('["run", "db:test:exec", "--", "npm", "run", "progression:rebuild:test"]');
    expect(bootstrap).toContain('[npmCli, "ci"]');
  });

  it("uses collision-resistant isolated PostgreSQL run directories", () => {
    const postgresWrapper = readFileSync(path.resolve("scripts/with-test-postgres.ts"), "utf8");
    expect(postgresWrapper).toContain("randomUUID()");
    expect(postgresWrapper).toContain("`cluster-${runId}`");
  });
});
