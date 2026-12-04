"use client";

import Link from "next/link";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main style={{ display: "grid", placeItems: "center", minHeight: "100vh", padding: 24, textAlign: "center" }}>
      <div style={{ display: "grid", gap: 12, justifyItems: "center", maxWidth: 420 }}>
        <h1 style={{ fontSize: 22 }}>Something went wrong / 出错了</h1>
        <p style={{ color: "var(--muted)" }}>Please try again. / 请重试。</p>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn primary" onClick={() => retry()}>Try again / 重试</button>
          <Link href="/" className="btn">Home / 首页</Link>
        </div>
      </div>
    </main>
  );
}
