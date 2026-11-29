import { describe, expect, it } from "vitest";
import { analyze, type Analysis } from "./analyzer";
import { RUBRICS, type DeliveryGuidelines } from "./rubrics";

/** BTHOR-12: guideline bands come from rubric data, differ by category, and use neutral "guideline" wording. */
const words = (n: number, filler = 0) =>
  [...Array.from({ length: n - filler }, () => "word"), ...Array.from({ length: filler }, () => "um")].join(" ");
const rules = (a: Analysis) => (a.status === "complete" ? a.tips.map((t) => t.rule) : []);
const run = (text: string, seconds: number, g: DeliveryGuidelines) =>
  analyze({ text, source: "live", durationSeconds: seconds, guidelines: g });

describe("category guidelines (BTHOR-12)", () => {
  const { star, technical, communication } = RUBRICS;

  it("each rubric carries its own bands", () => {
    for (const r of Object.values(RUBRICS)) {
      const g = r.guidelines;
      expect(g.paceWpm.min).toBeLessThan(g.paceWpm.max);
      expect(g.fillersPer100Max).toBeGreaterThan(0);
      expect(g.minWords).toBeGreaterThan(0);
    }
    expect(technical.guidelines).not.toEqual(star.guidelines);
    expect(communication.guidelines).not.toEqual(star.guidelines);
  });

  it("behavioral: 165 wpm is inside the band, 175 is above it", () => {
    expect(rules(run(words(165), 60, star.guidelines))).not.toContain("pace > 170 words/min");
    expect(rules(run(words(175), 60, star.guidelines))).toContain("pace > 170 words/min");
  });

  it("technical: the same 165 wpm answer is above the technical band", () => {
    expect(rules(run(words(165), 60, technical.guidelines))).toContain("pace > 160 words/min");
  });

  it("communication: 155 wpm is above its band and 4.5 fillers per 100 words is flagged", () => {
    expect(rules(run(words(155), 60, communication.guidelines))).toContain("pace > 150 words/min");
    // 200 words with 9 fillers = 4.5 per 100: flagged for communication (max 4), not for behavioral (max 5).
    expect(rules(run(words(200, 9), 90, communication.guidelines))).toContain("fillers per 100 words > 4");
    expect(rules(run(words(200, 9), 90, star.guidelines))).not.toContain("fillers per 100 words > 5");
  });

  it("technical: an 80-word answer is short by the technical guideline but not by the behavioral one", () => {
    expect(rules(run(words(80), 40, technical.guidelines))).toContain("total words < 90");
    expect(rules(run(words(80), 40, star.guidelines))).not.toContain("total words < 75");
  });

  it("uses whatever bands it is given (nothing hard-coded in the analyzer)", () => {
    const custom: DeliveryGuidelines = { ...star.guidelines, minWords: 500, answerKind: "test answers" };
    const a = run(words(200), 90, custom);
    expect(rules(a)).toContain("total words < 500");
    expect(a.status === "complete" && a.guidelines).toEqual(custom);
  });

  it("words every tip as a guideline, never as a score or a judgment", () => {
    const a = run(words(30, 6), 10, technical.guidelines);
    const messages = a.status === "complete" ? a.tips.map((t) => t.message) : [];
    expect(messages.length).toBeGreaterThan(0);
    for (const m of messages) {
      expect(m).toMatch(/guideline/i);
      expect(m).not.toMatch(/\b(bad|wrong|poor|fail|score)\b/i);
    }
  });

  it("defaults to the behavioral bands when no guidelines are passed", () => {
    const a = analyze({ text: words(175), source: "live", durationSeconds: 60 });
    expect(rules(a)).toContain("pace > 170 words/min");
  });
});
