import { NextResponse, type NextRequest } from "next/server";
import { isReportId } from "@/lib/schemas/report";
import { getReport } from "@/lib/server/reports";

/**
 * Report routes stream (the static shell is sent first, always as 200), so a
 * `notFound()` inside the page cannot change the HTTP status. The status is
 * therefore decided here, before any streaming:
 *   malformed id            -> 404 (no database call)
 *   well-formed, missing    -> 404
 *   storage unavailable     -> 503 + Retry-After (never a false 404)
 *   found                   -> continue to the page / image
 * The page keeps its own not-found and outage handling as a fallback for races.
 */
function page(status: number, title: string, message: string): NextResponse {
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><main style="font-family:system-ui,sans-serif;max-width:480px;margin:4rem auto;padding:0 1rem"><h1>${title}</h1><p>${message}</p><p><a href="/">Back to Meterline</a></p></main>`,
    {
      status,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "x-robots-tag": "noindex",
        "cache-control": "no-store",
        ...(status === 503 ? { "retry-after": "30" } : {}),
      },
    },
  );
}

export async function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/")[2];
  const notFound = () =>
    page(
      404,
      "Report not found",
      "This report link is not valid or no longer exists.",
    );
  if (!isReportId(id)) return notFound();

  const lookup = await getReport(id);
  if (lookup.status === "not_found") return notFound();
  if (lookup.status === "unavailable") {
    return page(
      503,
      "Report temporarily unavailable",
      "The link is probably fine. Please try again in a moment.",
    );
  }
  return NextResponse.next();
}

export const config = { matcher: "/r/:path*" };
