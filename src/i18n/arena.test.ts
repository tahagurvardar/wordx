import { describe, expect, it } from "vitest";
import { arenaCopy, formatCopy } from "./arena";

function shape(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => shape(child, prefix ? `${prefix}.${key}` : key));
}
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("Lexical Arena copy", () => {
  it("has identical keys and placeholders in English and Turkish", () => {
    const en = shape(arenaCopy.en);
    expect(shape(arenaCopy.tr)).toEqual(en);
    const read = (copy: unknown, path: string) => path.split(".").reduce((node, key) => (node as Record<string, unknown>)[key], copy) as string;
    for (const path of en) {
      expect(read(arenaCopy.tr, path).trim(), path).not.toBe("");
      expect(placeholders(read(arenaCopy.tr, path)), path).toEqual(placeholders(read(arenaCopy.en, path)));
    }
  });

  it("fills known placeholders and leaves unknown ones visible", () => {
    expect(formatCopy("{h} sa {m} dk", { h: 3, m: 7 })).toBe("3 sa 7 dk");
    expect(formatCopy("Best: {score}", {})).toBe("Best: {score}");
  });
});
