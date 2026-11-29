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

export interface Rubric {
  id: RubricId;
  name: string;
  version: string;
  criteria: readonly RubricCriterion[];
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
