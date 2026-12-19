// Production HTTP smoke test for /r/[id]. Requires a prior `npm run build`.
// Starts a mock PostgREST and `next start`, then checks real HTTP statuses.
import { spawn } from "node:child_process";
import http from "node:http";

const MOCK_PORT = 54398;
const APP_PORT = 3057;
const reports = new Map();
let outage = false;

const mock = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    const u = new URL(req.url, "http://x");
    const send = (code, obj) => {
      res.writeHead(code, { "content-type": "application/json" });
      res.end(obj === undefined ? "" : JSON.stringify(obj));
    };
    if (u.pathname.endsWith("/rpc/consume_quota")) return send(200, !outage);
    if (outage) return send(500, { error: "down" });
    if (u.pathname.endsWith("/reports") && req.method === "POST") {
      const r = JSON.parse(body);
      reports.set(r.id, r);
      return send(201);
    }
    if (u.pathname.endsWith("/reports") && req.method === "GET") {
      const id = (u.searchParams.get("id") ?? "").replace("eq.", "");
      const r = reports.get(id);
      return send(
        200,
        r ? [{ snapshot: r.snapshot, created_at: "2026-12-17T00:00:00Z" }] : [],
      );
    }
    send(404, {});
  });
});
await new Promise((r) => mock.listen(MOCK_PORT, "127.0.0.1", r));

const app = spawn("node_modules/.bin/next", ["start", "-p", String(APP_PORT)], {
  env: {
    ...process.env,
    SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
    SUPABASE_SERVICE_ROLE_KEY: "smoke-secret",
    NEXT_PUBLIC_SITE_URL: `http://localhost:${APP_PORT}`,
    OPENAI_API_KEY: "",
  },
  stdio: "ignore",
});

const base = `http://localhost:${APP_PORT}`;
let failed = 0;
const results = [];
function check(name, actual, expected) {
  const ok = actual === expected;
  if (!ok) failed++;
  results.push(
    `${ok ? "PASS" : "FAIL"}  ${name}: ${actual}${ok ? "" : ` (expected ${expected})`}`,
  );
}
const status = async (path) =>
  (await fetch(base + path, { redirect: "manual" })).status;

try {
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(base + "/robots.txt");
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
    if (i === 39) throw new Error("server did not start");
  }
  const created = await fetch(`${base}/api/reports`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      lines: [
        {
          id: "a",
          label: "ACME smoke",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 400000,
          avgInputTokens: 1500,
          avgOutputTokens: 400,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 60,
          batchablePct: 20,
        },
      ],
    }),
  });
  const { id } = await created.json();
  check("create report", created.status, 200);

  const page = await fetch(`${base}/r/${id}`);
  const html = await page.text();
  check("existing report page", page.status, 200);
  check(
    "page has savings content",
    html.includes("Estimated LLM cost savings"),
    true,
  );
  check("page has no private label", html.includes("ACME"), false);
  check(
    "existing report OG image",
    await status(`/r/${id}/opengraph-image`),
    200,
  );
  check(
    "existing report Twitter image",
    await status(`/r/${id}/twitter-image`),
    200,
  );
  check(
    "valid-format missing report",
    await status("/r/AAAAAAAAAAAAAAAAAAAAAA"),
    404,
  );
  check(
    "missing report OG image",
    await status("/r/AAAAAAAAAAAAAAAAAAAAAA/opengraph-image"),
    404,
  );
  check("malformed id (short)", await status("/r/short"), 404);
  check("malformed id (injection)", await status("/r/%27%20or%201=1--"), 404);

  outage = true;
  check("storage outage, existing id", await status(`/r/${id}`), 503);
  check(
    "storage outage, unknown id",
    await status("/r/AAAAAAAAAAAAAAAAAAAAAA"),
    503,
  );
  check("malformed id during outage", await status("/r/short"), 404);
  outage = false;
  check("recovers after outage", await status(`/r/${id}`), 200);
} catch (error) {
  failed++;
  results.push(`FAIL  ${error instanceof Error ? error.message : error}`);
} finally {
  app.kill();
  mock.close();
}
console.log(results.join("\n"));
console.log(failed === 0 ? "\nSMOKE OK" : `\nSMOKE FAILED (${failed})`);
process.exit(failed === 0 ? 0 : 1);
