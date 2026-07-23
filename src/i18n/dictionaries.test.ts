import { describe, expect, it } from "vitest";
import { dictionaries, supportedLocales } from "@/i18n/dictionaries";

function leafPaths(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  if (Array.isArray(value)) return value.flatMap((item, index) => leafPaths(item, `${prefix}[${index}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => leafPaths(child, prefix ? `${prefix}.${key}` : key));
  }
  return [];
}

describe("locale dictionaries", () => {
  it("has a dictionary for every supported locale", () => {
    expect(Object.keys(dictionaries).sort()).toEqual([...supportedLocales].sort());
  });

  it("keeps Turkish and English structurally complete", () => {
    expect(leafPaths(dictionaries.tr).sort()).toEqual(leafPaths(dictionaries.en).sort());
  });

  it("contains no blank translated strings", () => {
    for (const dictionary of Object.values(dictionaries)) {
      expect(leafPaths(dictionary).length).toBeGreaterThan(0);
      expect(JSON.stringify(dictionary)).not.toMatch(/:\s*"\s*"/u);
    }
  });

  it("identifies the bilingual v1.0.0 release candidate in the footer", () => {
    expect(dictionaries.en.footer.phase).toBe("v1.0.0 · Release candidate");
    expect(dictionaries.tr.footer.phase).toBe("v1.0.0 · Sürüm adayı");
  });
});
