import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PROMPT_CATEGORIES, PROMPTS } from "./prompts";
import { RUBRIC_FOR_CATEGORY, RUBRICS, rubricFor } from "./rubrics";

const golden = JSON.parse(readFileSync(join(process.cwd(), "data", "golden", "v0.json"), "utf8")) as {
  rubrics: Record<string, string[]>;
  answers: { promptId: string; rubric: string }[];
};

describe("rubric definitions (BTHOR-10)", () => {
  it("defines STAR, Technical and Communication rubrics, each versioned with described criteria", () => {
    expect(Object.keys(RUBRICS).sort()).toEqual(["communication", "star", "technical"]);
    for (const r of Object.values(RUBRICS)) {
      expect(r.version.startsWith(`${r.id}/`)).toBe(true);
      expect(r.version).toMatch(/\/\d+$/);
      expect(r.criteria.length).toBeGreaterThanOrEqual(4);
      expect(new Set(r.criteria.map((c) => c.id)).size).toBe(r.criteria.length);
      for (const c of r.criteria) {
        expect(c.label.length).toBeGreaterThan(0);
        expect(c.description.length).toBeGreaterThan(20);
      }
    }
  });

  it("maps every prompt to exactly one rubric", () => {
    for (const category of PROMPT_CATEGORIES) expect(RUBRICS[RUBRIC_FOR_CATEGORY[category]]).toBeDefined();
    for (const p of PROMPTS) {
      const matches = Object.values(RUBRICS).filter((r) => r === rubricFor(p.category));
      expect(matches, p.id).toHaveLength(1);
    }
  });

  it("uses the same criterion ids as the hand-labeled golden set", () => {
    for (const [id, criteria] of Object.entries(golden.rubrics)) {
      expect(RUBRICS[id as keyof typeof RUBRICS].criteria.map((c) => c.id)).toEqual(criteria);
    }
  });

  it("agrees with the golden set about which rubric each labeled prompt uses", () => {
    for (const a of golden.answers) {
      const prompt = PROMPTS.find((p) => p.id === a.promptId);
      expect(prompt, `golden prompt ${a.promptId} is in the catalog`).toBeDefined();
      expect(rubricFor(prompt!.category).id).toBe(a.rubric);
    }
  });
});
