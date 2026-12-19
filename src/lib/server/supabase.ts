import { envValue } from "@/lib/env";

export interface SupabaseConfig {
  url: string;
  serviceKey: string;
}

/** Server-only. The service-role key must never reach client code. */
export function supabaseConfig(): SupabaseConfig | null {
  const url = envValue("SUPABASE_URL");
  const serviceKey = envValue("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return null;
  return { url: url.replace(/\/+$/, ""), serviceKey };
}

export class SupabaseError extends Error {}

/** Minimal PostgREST call. Throws SupabaseError on any non-2xx or network failure. */
export async function supabaseRequest(
  path: string,
  init: {
    method: "GET" | "POST" | "PATCH";
    body?: unknown;
    prefer?: string;
    fetchImpl?: typeof fetch;
    config?: SupabaseConfig | null;
  },
): Promise<unknown> {
  const config = init.config ?? supabaseConfig();
  if (!config) throw new SupabaseError("Supabase is not configured");
  const doFetch = init.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await doFetch(`${config.url}/rest/v1/${path}`, {
      method: init.method,
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
        "Content-Type": "application/json",
        ...(init.prefer ? { Prefer: init.prefer } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
  } catch {
    throw new SupabaseError("Supabase request failed");
  }
  if (!response.ok) throw new SupabaseError(`Supabase ${response.status}`);
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new SupabaseError("Supabase returned invalid JSON");
  }
}
