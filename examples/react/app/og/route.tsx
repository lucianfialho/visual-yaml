import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#0a0a0a",
        padding: "60px 80px",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <span style={{ fontSize: 36, color: "white", fontWeight: 400 }}>
          visual-yaml
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flex: 1,
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "16px",
        }}
      >
        <span
          style={{
            fontSize: 72,
            fontWeight: 400,
            color: "white",
            letterSpacing: "-0.02em",
            textAlign: "center",
            lineHeight: 1.2,
          }}
        >
          The Visual YAML Editor
        </span>
        <span
          style={{
            fontSize: 28,
            color: "#888",
            textAlign: "center",
          }}
        >
          Schema-aware. Embeddable. Extensible.
        </span>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
    },
  );
}
