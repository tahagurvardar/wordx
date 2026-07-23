import path from "node:path";
import { describe, expect, it } from "vitest";
import { assertDrillDatabaseName, assertDrillPath, assertSafeDrillTarget } from "./restore-drill-safety";

function databaseUrl(host: string) {
  const url = new URL(`postgresql://${host}/postgres`);
  url.username = "user";
  url.password = "pass";
  return url;
}

describe("restore drill safety", () => {
  it("accepts only uniquely prefixed source and target databases", () => {
    expect(() => assertDrillDatabaseName("wordx_restore_drill_source_123_456")).not.toThrow();
    expect(() => assertDrillDatabaseName("wordx_restore_drill_target_123_456")).not.toThrow();
    for (const unsafe of ["postgres", "wordx_restore_drill_source", "wordx_restore_drill_source_1;DROP", "wordx_test"]) {
      expect(() => assertDrillDatabaseName(unsafe)).toThrow("Unsafe");
    }
  });

  it("requires explicit acknowledgement for non-local database hosts", () => {
    expect(() => assertSafeDrillTarget(databaseUrl("127.0.0.1:5432"))).not.toThrow();
    expect(() => assertSafeDrillTarget(databaseUrl("database.example"))).toThrow("Non-local");
    expect(() => assertSafeDrillTarget(databaseUrl("database.example"), "I_UNDERSTAND_ISOLATED_DATABASES")).not.toThrow();
  });

  it("permits cleanup only below the dedicated drill directory", () => {
    const root = path.resolve(".wordx-postgres", "restore-drill");
    expect(() => assertDrillPath(root, path.join(root, "run-123"))).not.toThrow();
    expect(() => assertDrillPath(root, root)).toThrow("Unsafe");
    expect(() => assertDrillPath(root, path.dirname(root))).toThrow("Unsafe");
  });
});
