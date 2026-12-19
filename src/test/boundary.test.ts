import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

/** Normalises Windows backslashes so path assertions behave the same on every OS. */
function toPosix(path: string): string {
  return path.replaceAll("\\", "/");
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)
      ? [toPosix(path)]
      : [];
  });
}

/** Everything that can end up in the browser bundle. */
const CLIENT_DIRS = [
  "components",
  "lib/workload",
  "lib/schemas",
  "lib/catalog",
].map((d) => join(SRC, d));
const clientFiles = CLIENT_DIRS.flatMap(files);

describe("server-only secrets stay on the server", () => {
  it("scans a meaningful number of client files", () => {
    expect(clientFiles.length).toBeGreaterThan(20);
  });

  it("client-reachable code never imports server modules or reads process.env", () => {
    for (const file of clientFiles) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/@\/lib\/server/);
      expect(source, file).not.toMatch(/process\.env/);
      expect(source, file).not.toMatch(/OPENAI_API_KEY/);
    }
  });

  it("no source file exposes the API key through NEXT_PUBLIC_", () => {
    for (const file of files(SRC)) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(
        /NEXT_PUBLIC_[A-Z_]*(KEY|SECRET|TOKEN)/,
      );
    }
  });

  it("only server modules read OPENAI_API_KEY", () => {
    const readers = files(SRC).filter((f) =>
      readFileSync(f, "utf8").includes("OPENAI_API_KEY"),
    );
    for (const file of readers) expect(file).toMatch(/lib\/server\//);
  });
});
