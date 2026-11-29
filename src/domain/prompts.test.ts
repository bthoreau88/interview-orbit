import { describe, expect, it } from "vitest";
import { PROMPT_CATEGORIES, PROMPTS, findPrompt, promptsFor } from "./prompts";

describe("prompt catalog (BTHOR-9)", () => {
  it("has a Technical category with exactly 4 prompts", () => {
    expect(PROMPT_CATEGORIES).toContain("Technical");
    const technical = promptsFor("Technical");
    expect(technical).toHaveLength(4);
    expect(technical.every((p) => p.category === "Technical")).toBe(true);
  });

  it("filters to one category and 'All' returns the whole catalog", () => {
    expect(promptsFor("All")).toHaveLength(PROMPTS.length);
    for (const c of PROMPT_CATEGORIES) {
      const shown = promptsFor(c);
      expect(shown.length).toBeGreaterThan(0);
      expect(shown.every((p) => p.category === c)).toBe(true);
    }
    const total = PROMPT_CATEGORIES.reduce((n, c) => n + promptsFor(c).length, 0);
    expect(total).toBe(PROMPTS.length);
  });

  it("has unique ids that each resolve back to their prompt", () => {
    const ids = PROMPTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of PROMPTS) expect(findPrompt(p.id)).toBe(p);
    expect(findPrompt("tech-debug-prod")?.category).toBe("Technical");
  });
});
