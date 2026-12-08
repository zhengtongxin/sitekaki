import type { OgCard } from "./ogCard";

/** The 1200x630 share card as an ImageResponse element (inline styles only, flex layout). */
export function OgCardView({ card }: { card: OgCard }) {
  const { bg, fg, accent, dark, kind, name, subtitle, address } = card;
  const muted = dark ? "#c4c9d2" : fg;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: bg, color: fg, fontFamily: "sans-serif" }}>
      {dark && <div style={{ width: 28, height: "100%", background: accent, display: "flex" }} />}
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, height: "100%", justifyContent: kind === "text" ? "space-between" : "flex-end", padding: "72px 80px" }}>
        {kind === "text" ? (
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "space-between" }}>
            <div style={{ width: 96, height: 10, borderRadius: 5, background: dark ? accent : fg, opacity: dark ? 1 : 0.85, display: "flex" }} />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: name.length > 28 ? 84 : 112, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, display: "flex" }}>{name}</div>
              {subtitle && (
                <div style={{ marginTop: 32, fontSize: 40, lineHeight: 1.35, color: muted, opacity: dark ? 1 : 0.92, display: "flex", maxWidth: 980, maxHeight: 108, overflow: "hidden" }}>{subtitle}</div>
              )}
            </div>
            <div style={{ fontSize: 28, color: muted, opacity: 0.8, display: "flex" }}>{address}</div>
          </div>
        ) : (
          <div style={{ fontSize: 48, fontWeight: 600, color: muted, display: "flex" }}>{address}</div>
        )}
      </div>
    </div>
  );
}
