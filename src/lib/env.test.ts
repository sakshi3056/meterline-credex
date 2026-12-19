import { afterEach, describe, expect, it, vi } from "vitest";
import { envInt, envValue } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("env helpers", () => {
  it("treats blank and whitespace values as unset", () => {
    vi.stubEnv("X_TEST", "");
    expect(envValue("X_TEST")).toBeUndefined();
    vi.stubEnv("X_TEST", "   ");
    expect(envValue("X_TEST")).toBeUndefined();
    vi.stubEnv("X_TEST", " abc ");
    expect(envValue("X_TEST")).toBe("abc");
  });

  it("falls back for blank, negative, fractional or non-numeric integers", () => {
    for (const bad of ["", "-1", "1.5", "abc"]) {
      vi.stubEnv("N_TEST", bad);
      expect(envInt("N_TEST", 7)).toBe(7);
    }
    vi.stubEnv("N_TEST", "0");
    expect(envInt("N_TEST", 7)).toBe(0);
    vi.stubEnv("N_TEST", "25");
    expect(envInt("N_TEST", 7)).toBe(25);
  });
});
