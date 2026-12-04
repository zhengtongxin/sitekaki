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

const now = () => Math.floor(Date.now() / 1000);
const auth = {
  getUser: vi.fn(async () => ({ data: { user: { id: "u1" } as { id: string } | null }, error: null })),
  getClaims: vi.fn(async (): Promise<{ data: unknown; error: unknown }> => ({
    data: { claims: { sub: "u1", amr: [{ method: "recovery", timestamp: now() - 30 }] } },
    error: null,
  })),
  updateUser: vi.fn(async (): Promise<{ error: unknown }> => ({ error: null })),
  exchangeCodeForSession: vi.fn(async (): Promise<{ error: unknown }> => ({ error: null })),
};
vi.mock("@/lib/supabase/server", () => ({ db: vi.fn(async () => ({ auth })) }));

import { POST } from "@/app/api/auth/password/route";
import { GET as callback } from "@/app/auth/callback/route";

const HOST = "sitekaki.test";
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://${HOST}/api/auth/password`, {
    method: "POST",
    headers: { origin: `https://${HOST}`, host: HOST, "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const good = { password: "correct horse" };
const claims = (amr: unknown, sub = "u1") =>
  auth.getClaims.mockResolvedValueOnce({ data: { claims: { sub, amr } }, error: null });

beforeEach(() => {
  vi.clearAllMocks();
  jar.clear();
  jar.set("sk_reset", "1");
});

describe("POST /api/auth/password", () => {
  it("403 for a foreign or missing Origin, before touching auth", async () => {
    expect((await POST(req(good, { origin: "https://evil.test" }))).status).toBe(403);
    expect((await POST(req(good, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect(auth.getUser).not.toHaveBeenCalled();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("401 when signed out", async () => {
    auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    expect((await POST(req(good))).status).toBe(401);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("403 without the sk_reset cookie", async () => {
    jar.clear();
    expect((await POST(req(good))).status).toBe(403);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("400 for a missing, non-string, short or overlong password", async () => {
    for (const body of [{}, { password: 12345678 }, { password: "short" }, { password: "x".repeat(73) }]) {
      expect((await POST(req(body))).status).toBe(400);
    }
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("403 when the session is not a fresh recovery", async () => {
    claims([{ method: "password", timestamp: now() - 3600 }]);
    expect((await POST(req(good))).status).toBe(403);
    claims([{ method: "recovery", timestamp: now() - 3600 }]);
    expect((await POST(req(good))).status).toBe(403);
    claims(undefined);
    expect((await POST(req(good))).status).toBe(403);
    claims([{ method: "recovery", timestamp: now() }], "someone-else");
    expect((await POST(req(good))).status).toBe(403);
    auth.getClaims.mockResolvedValueOnce({ data: null, error: new Error("bad jwt") });
    expect((await POST(req(good))).status).toBe(403);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("accepts a recent sign-in of any method", async () => {
    claims([{ method: "password", timestamp: now() - 7200 }, { method: "otp", timestamp: now() - 60 }]);
    expect((await POST(req(good))).status).toBe(200);
  });

  it("200 updates the password and clears the cookie", async () => {
    const res = await POST(req(good));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "correct horse" });
    expect(res.headers.get("set-cookie")).toMatch(/sk_reset=;.*Max-Age=0/i);
  });

  it("422 when Supabase refuses the update", async () => {
    auth.updateUser.mockResolvedValueOnce({ error: new Error("weak") });
    expect((await POST(req(good))).status).toBe(422);
  });
});

describe("GET /auth/callback", () => {
  const cb = (q: string) => callback(new Request(`https://${HOST}/auth/callback?${q}`));

  it("sets sk_reset only on the redirect to /reset", async () => {
    const res = await cb("code=abc&next=/reset");
    expect(res.headers.get("location")).toBe(`https://${HOST}/reset`);
    const set = res.headers.get("set-cookie") ?? "";
    expect(set).toMatch(/sk_reset=1/);
    expect(set).toMatch(/HttpOnly/i);
    expect(set).toMatch(/SameSite=lax/i);
    expect(set).toMatch(/Max-Age=600/i);
    expect(set).toMatch(/Path=\//);
  });

  it("never uses next as a target and sets no reset cookie elsewhere", async () => {
    jar.clear();
    const res = await cb("code=abc&next=https://evil.test");
    expect(res.headers.get("location")).toBe(`https://${HOST}/`);
    expect(res.headers.get("set-cookie") ?? "").not.toMatch(/sk_reset/);
  });

  it("failed exchange goes to /login without the cookie", async () => {
    auth.exchangeCodeForSession.mockResolvedValueOnce({ error: new Error("bad") });
    const res = await cb("code=abc&next=/reset");
    expect(res.headers.get("location")).toBe(`https://${HOST}/login?error=link`);
    expect(res.headers.get("set-cookie") ?? "").not.toMatch(/sk_reset/);
  });
});
