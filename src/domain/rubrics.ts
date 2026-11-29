import type { PromptCategory } from "./prompts";

/**
 * Versioned rubric definitions (BTHOR-10). A rubric is the list of things a strong answer covers for one kind of
 * question. The criterion ids match the hand-labeled golden set (data/golden/v0.json), so a future evaluator and the
 * self-review checklist (BTHOR-11) score against the same definitions.
 *
 * Changing a criterion's meaning means bumping the rubric version; saved self-reviews keep the version they used.
 */
export type RubricId = "star" | "technical" | "communication";

export interface RubricCriterion {
  id: string;
  label: string;
  description: string;
}

/**
 * Delivery guidelines for one kind of answer (BTHOR-12). These are product choices for practice, not research
 * standards, and the app always calls them guidelines. They live here, next to the rubric, instead of being
 * hard-coded in the analyzer.
 */
export interface DeliveryGuidelines {
  /** Used in tip wording, e.g. "technical answers". */
  answerKind: string;
  paceWpm: { min: number; max: number };
  /** A tip appears above this many filler words per 100 words. */
  fillersPer100Max: number;
  /** A tip appears below this many words. */
  minWords: number;
  /** What a complete answer of this kind usually covers, used in the short-answer tip. */
  coverageHint: string;
}

export interface Rubric {
  id: RubricId;
  name: string;
  version: string;
  criteria: readonly RubricCriterion[];
  guidelines: DeliveryGuidelines;
}

const relevance: RubricCriterion = {
  id: "relevance",
  label: "Answers the question",
  description: "The answer is about what was asked, not a nearby topic that is easier to talk about.",
};

export const RUBRICS: Readonly<Record<RubricId, Rubric>> = {
  star: {
    id: "star",
    name: "STAR (behavioral)",
    version: "star/1",
    guidelines: {
      answerKind: "behavioral answers",
      paceWpm: { min: 110, max: 170 },
      fillersPer100Max: 5,
      minWords: 75,
      coverageHint: "the situation, your action, and the result",
    },
    criteria: [
      relevance,
      { id: "situation", label: "Situation", description: "Sets the scene: where, when, and what was at stake." },
      { id: "task", label: "Task", description: "Says what you were personally responsible for." },
      { id: "action", label: "Action", description: "Describes the specific steps you took, in your own voice (I, not we)." },
      { id: "result", label: "Result", description: "Ends with an outcome, ideally measurable, and what you learned." },
    ],
  },
  technical: {
    id: "technical",
    name: "Technical",
    version: "technical/1",
    // Explaining a technical approach runs slower and longer than telling a story.
    guidelines: {
      answerKind: "technical answers",
      paceWpm: { min: 100, max: 160 },
      fillersPer100Max: 6,
      minWords: 90,
      coverageHint: "the problem, your approach, one trade-off, and how you would verify it",
    },
    criteria: [
      relevance,
      { id: "restates_problem", label: "Restates the problem", description: "Confirms what is being solved and any constraints before solving it." },
      { id: "approach", label: "Approach", description: "Walks through a concrete approach in a sensible order." },
      { id: "tradeoff", label: "Trade-off", description: "Names at least one trade-off and why it is acceptable." },
      { id: "example_or_verification", label: "Example or verification", description: "Shows how you would test it or gives a concrete example." },
    ],
  },
  communication: {
    id: "communication",
    name: "Communication",
    version: "communication/1",
    // Explaining to a non-technical listener rewards a steadier pace and fewer verbal pauses.
    guidelines: {
      answerKind: "explanations for a non-technical listener",
      paceWpm: { min: 100, max: 150 },
      fillersPer100Max: 4,
      minWords: 60,
      coverageHint: "the big picture, an example, and a check that the listener followed",
    },
    criteria: [
      relevance,
      { id: "audience", label: "Fits the audience", description: "Uses words the listener already knows and avoids unexplained jargon." },
      { id: "structure", label: "Clear structure", description: "Big picture first, then the details, then a short summary." },
      { id: "example", label: "Analogy or example", description: "Uses an analogy or example to make the idea concrete." },
      { id: "check_understanding", label: "Checks understanding", description: "Invites a question or checks that the listener followed." },
    ],
  },
};

/** Which rubric applies to each prompt category. Every category maps to exactly one rubric. */
export const RUBRIC_FOR_CATEGORY: Readonly<Record<PromptCategory, RubricId>> = {
  Behavioral: "star",
  Teamwork: "star",
  "Problem solving": "star",
  Leadership: "star",
  Communication: "communication",
  Technical: "technical",
};

export function rubricFor(category: PromptCategory): Rubric {
  return RUBRICS[RUBRIC_FOR_CATEGORY[category]];
}
