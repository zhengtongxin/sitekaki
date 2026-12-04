export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ display: "grid", placeItems: "center", minHeight: "60vh", padding: 24, textAlign: "center" }}
    >
      <p style={{ fontSize: 16 }}>Loading… / 加载中…</p>
    </div>
  );
}
