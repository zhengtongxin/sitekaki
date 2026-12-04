import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getUser = vi.fn(async () => ({ data: { user: null }, error: null }));
vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn(() => ({ auth: { getUser } })) }));

async function load() {
  vi.resetModules();
  vi.stubEnv("ROOT_DOMAIN", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pk");
  delete process.env.ROOT_DOMAIN; // unset => "localhost"
  return (await import("@/proxy")).proxy;
}
const req = (host: string, path = "/") => new NextRequest(`http://${host}${path}`, { headers: { host: `${host}` } });
const rewritten = (res: Response) => res.headers.get("x-middleware-rewrite");

beforeEach(() => {
  getUser.mockClear();
});

describe("proxy tenant routing", () => {
  it("rewrites tenant root to /s/<slug>", async () => {
    const proxy = await load();
    const res = await proxy(req("tembusu.localhost:3000"));
    expect(rewritten(res)).toContain("/s/tembusu");
    expect(getUser).not.toHaveBeenCalled();
  });

  it("falls back to NEXT_PUBLIC_ROOT_DOMAIN when ROOT_DOMAIN is unset", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pk");
    vi.stubEnv("ROOT_DOMAIN", "");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "Example.test");
    const { proxy } = await import("@/proxy");
    const res = await proxy(req("tembusu.example.test"));
    vi.unstubAllEnvs();
    expect(rewritten(res)).toContain("/s/tembusu");
  });

  it("404s other tenant paths such as /builder", async () => {
    const proxy = await load();
    expect((await proxy(req("tembusu.localhost", "/builder/x"))).status).toBe(404);
  });

  it("passes robots.txt through on a tenant host", async () => {
    const proxy = await load();
    const res = await proxy(req("tembusu.localhost", "/robots.txt"));
    expect(res.status).toBe(200);
    expect(rewritten(res)).toBeNull();
    expect(getUser).not.toHaveBeenCalled();
  });

  it.each(["www.localhost", "a.b.localhost"])("does not treat %s as a tenant", async (host) => {
    const proxy = await load();
    const res = await proxy(req(host));
    expect(res.status).toBe(200);
    expect(rewritten(res)).toBeNull();
  });
});

describe("proxy on the root domain", () => {
  it.each(["/sitemap.xml", "/robots.txt"])("skips Supabase for %s", async (path) => {
    const proxy = await load();
    const res = await proxy(req("localhost:3000", path));
    expect(res.status).toBe(200);
    expect(getUser).not.toHaveBeenCalled();
  });

  it("refreshes the session once on /", async () => {
    const proxy = await load();
    await proxy(req("localhost:3000"));
    expect(getUser).toHaveBeenCalledTimes(1);
  });
});
