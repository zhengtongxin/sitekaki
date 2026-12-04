export default function SiteNotFound() {
  return (
    <main style={{ display: "grid", placeItems: "center", minHeight: "100vh", padding: 24, textAlign: "center" }}>
      <div style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <h1 style={{ fontSize: 22 }}>This site is not published / 此网站尚未发布</h1>
        <p style={{ color: "var(--muted)" }}>The site you are looking for is unavailable. / 您访问的网站暂不可用。</p>
      </div>
    </main>
  );
}
