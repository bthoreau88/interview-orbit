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
