import { ImageResponse } from "next/og";
import { getReport } from "@/lib/server/reports";

export const alt = "Estimated LLM cost savings from Meterline";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lookup = await getReport(id);
  const h =
    lookup.status === "found" ? lookup.snapshot.dashboard.headline : null;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#0a463a",
        color: "#ffffff",
        padding: 72,
      }}
    >
      <div style={{ display: "flex", fontSize: 34, fontWeight: 600 }}>
        Meterline
      </div>
      {h ? (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 40, color: "#b3dccd" }}>
            Estimated LLM savings
          </div>
          <div style={{ display: "flex", fontSize: 128, fontWeight: 700 }}>
            {h.monthlySavings}/mo
          </div>
          <div style={{ display: "flex", fontSize: 44, marginTop: 8 }}>
            {h.savingsPct} less · {h.annualSavings}/year
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", fontSize: 76, fontWeight: 700 }}>
          What would you save on LLM costs?
        </div>
      )}
      <div style={{ display: "flex", fontSize: 26, color: "#b3dccd" }}>
        An estimate from official list prices. Not a quote.
      </div>
    </div>,
    { ...size },
  );
}
