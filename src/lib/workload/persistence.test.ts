import { describe, expect, it } from "vitest";
import { createEmptyLine } from "./draft";
import {
  createDefaultState,
  deserializeState,
  serializeState,
} from "./persistence";

describe("form persistence", () => {
  it("round-trips lines, marks and the intake text", () => {
    const state = {
      intakeText: "40k chats a month",
      lines: [
        {
          ...createEmptyLine("a"),
          provider: "openai" as const,
          modelId: "gpt-6-luna",
          marks: { modelId: "inferred" as const },
        },
        createEmptyLine("b"),
      ],
    };
    expect(deserializeState(serializeState(state))).toEqual(state);
  });

  it("returns a fresh form for nothing saved", () => {
    const state = deserializeState(null);
    expect(state.lines).toHaveLength(1);
    expect(state.intakeText).toBe("");
  });

  it("recovers from corrupt JSON, wrong version and tampered shapes", () => {
    const fresh = createDefaultState().lines.length;
    expect(deserializeState("{not json").lines).toHaveLength(fresh);
    expect(
      deserializeState(
        JSON.stringify({ version: 99, lines: [], intakeText: "" }),
      ).lines,
    ).toHaveLength(fresh);
    expect(
      deserializeState(
        JSON.stringify({ version: 1, lines: [{ id: 1 }], intakeText: "" }),
      ).lines,
    ).toHaveLength(fresh);
    expect(
      deserializeState(
        JSON.stringify({ version: 1, lines: [], intakeText: "" }),
      ).lines,
    ).toHaveLength(fresh);
  });

  it("rejects saved state with more than 10 lines or an unknown provider", () => {
    const eleven = Array.from({ length: 11 }, (_, i) =>
      createEmptyLine(`l${i}`),
    );
    expect(
      deserializeState(serializeState({ lines: eleven, intakeText: "" })).lines,
    ).toHaveLength(1);
    const evil = { ...createEmptyLine("x"), provider: "evil" };
    expect(
      deserializeState(
        JSON.stringify({ version: 1, lines: [evil], intakeText: "" }),
      ).lines[0]?.provider,
    ).toBe("");
  });
});
