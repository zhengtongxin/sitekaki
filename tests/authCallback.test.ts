import { beforeEach, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: vi.fn(),
    delete: vi.fn(),
  })),
}));

const exchangeCodeForSession = vi.fn(async (): Promise<{ error: unknown }> => ({ error: null }));
vi.mock("@/lib/supabase/server", () => ({ db: vi.fn(async () => ({ auth: { exchangeCodeForSession } })) }));

import { GET } from "@/app/auth/callback/route";

const call = (qs: string) => GET(new Request(`https://sitekaki.test/auth/callback${qs}`));
const loc = (r: Response) => new URL(r.headers.get("location")!);

beforeEach(() => {
  vi.clearAllMocks();
  jar.clear();
  exchangeCodeForSession.mockResolvedValue({ error: null });
});

describe("GET /auth/callback", () => {
  it("redirects to /login?error=link without a code", async () => {
    const r = await call("");
    const u = loc(r);
    expect(u.pathname + u.search).toBe("/login?error=link");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("redirects to /login?error=link when the exchange fails", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({ error: new Error("bad") });
    const u = loc(await call("?code=abc"));
    expect(u.pathname + u.search).toBe("/login?error=link");
  });

  it("redirects to / on success without setting sk_reset", async () => {
    const r = await call("?code=abc");
    expect(loc(r).pathname).toBe("/");
    expect(r.headers.get("set-cookie") ?? "").not.toContain("sk_reset");
  });

  it("next=/reset goes to /reset and sets httpOnly sk_reset", async () => {
    const r = await call("?code=abc&next=/reset");
    expect(loc(r).pathname).toBe("/reset");
    const c = r.headers.get("set-cookie") ?? "";
    expect(c).toContain("sk_reset=1");
    expect(c.toLowerCase()).toContain("httponly");
  });

  it("sk_recover cookie goes to /reset and sets sk_reset", async () => {
    jar.set("sk_recover", "1");
    const r = await call("?code=abc");
    expect(loc(r).pathname).toBe("/reset");
    expect(r.headers.get("set-cookie") ?? "").toContain("sk_reset=1");
  });

  it("never redirects off-site via next", async () => {
    const r = await call("?code=abc&next=https://evil.com");
    const u = loc(r);
    expect(u.origin).toBe("https://sitekaki.test");
    expect(u.pathname).toBe("/");
  });
});
