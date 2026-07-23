import { describe, expect, it } from "vitest";
import { assertReleaseNodeVersion } from "./release-runtime";

describe("release runtime", () => {
  it("accepts Node 22 and rejects other major versions", () => {
    expect(() => assertReleaseNodeVersion("22.23.1")).not.toThrow();
    expect(() => assertReleaseNodeVersion("21.7.0")).toThrow("requires Node.js 22.x");
    expect(() => assertReleaseNodeVersion("24.11.1")).toThrow("requires Node.js 22.x");
  });
});
