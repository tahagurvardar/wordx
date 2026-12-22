import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "./csp";

const directive = (policy: string, name: string) => policy.split("; ").find((part) => part.startsWith(name + " "));

describe("content security policy", () => {
  it("allows scripts only by nonce and strict-dynamic in production", () => {
    const policy = buildContentSecurityPolicy("abc123", { development: false, upgradeInsecure: true });
    expect(directive(policy, "script-src")).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(policy).not.toMatch(/script-src[^;]*unsafe-(inline|eval)/);
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  it("adds eval only for the development server and no insecure upgrade locally", () => {
    const policy = buildContentSecurityPolicy("n", { development: true, upgradeInsecure: false });
    expect(directive(policy, "script-src")).toContain("'unsafe-eval'");
    expect(policy).not.toContain("upgrade-insecure-requests");
  });

  it("never lists a third-party origin", () => {
    expect(buildContentSecurityPolicy("n", { development: false, upgradeInsecure: false })).not.toMatch(/https?:\/\//);
  });
});
