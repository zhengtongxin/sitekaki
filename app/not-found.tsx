import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ display: "grid", placeItems: "center", minHeight: "100vh", padding: 24, textAlign: "center" }}>
      <div style={{ display: "grid", gap: 12, justifyItems: "center", maxWidth: 420 }}>
        <h1 style={{ fontSize: 22 }}>Page not found / 页面不存在</h1>
        <p style={{ color: "var(--muted)" }}>The page you are looking for does not exist. / 您访问的页面不存在。</p>
        <Link href="/" className="btn primary">Back to home / 返回首页</Link>
      </div>
    </main>
  );
}
