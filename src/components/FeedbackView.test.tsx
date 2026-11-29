import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { analyze } from "../domain/analyzer";
import { FeedbackView } from "./FeedbackView";

afterEach(cleanup);
const TEXT = "I planned the sprint and reviewed the tests with the team.";

describe("FeedbackView manual-transcript warning (BTHOR-8)", () => {
  it("warns that fillers may be undercounted when the transcript was typed", () => {
    render(<FeedbackView analysis={analyze({ text: TEXT, source: "manual", durationSeconds: 20 })} />);
    expect(screen.getByTestId("manual-undercount-warning").textContent).toContain("may be undercounted");
  });

  it.each(["live", "demo"] as const)("shows no undercount warning for a %s transcript", (source) => {
    render(<FeedbackView analysis={analyze({ text: TEXT, source, durationSeconds: 20 })} />);
    expect(screen.queryByTestId("manual-undercount-warning")).toBeNull();
  });
});

describe("FeedbackView value labels (BTHOR-13)", () => {
  it("labels every metric MEASURED and every suggestion GUIDELINE", () => {
    // Short and filler-heavy, so at least two guideline tips fire.
    const analysis = analyze({ text: "Um, uh, I, um, fixed it.", source: "live", durationSeconds: 20 });
    const { container } = render(<FeedbackView analysis={analysis} />);
    const terms = container.querySelectorAll(".metric dt");
    expect(terms).toHaveLength(4);
    terms.forEach((dt) => expect(dt.querySelector('[data-kind="measured"]')?.textContent).toBe("MEASURED"));
    const tips = screen.getAllByTestId("tip");
    expect(tips.length).toBeGreaterThanOrEqual(2);
    tips.forEach((li) => expect(li.querySelector('[data-kind="guideline"]')?.textContent).toBe("GUIDELINE"));
  });

  it("keeps the numbers themselves free of label text", () => {
    render(<FeedbackView analysis={analyze({ text: TEXT, source: "manual", durationSeconds: 20 })} />);
    expect(screen.getByTestId("metric-words").textContent).toBe("11");
  });
});
