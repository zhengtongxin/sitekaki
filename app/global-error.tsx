"use client";

export default function GlobalError({ retry }: { error?: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif" }}>
        <main style={{ display: "grid", placeItems: "center", minHeight: "100vh", padding: 24, textAlign: "center" }}>
          <div style={{ display: "grid", gap: 12, justifyItems: "center", maxWidth: 420 }}>
            <h1 style={{ fontSize: 22 }}>Something went wrong / 出错了</h1>
            <p style={{ color: "#666" }}>Please try again. / 请重试。</p>
            <button
              type="button"
              onClick={() => retry()}
              style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #ccc", background: "#111", color: "#fff", cursor: "pointer" }}
            >
              Try again / 重试
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
