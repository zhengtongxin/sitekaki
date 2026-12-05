import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* eslint-disable @typescript-eslint/no-explicit-any */

const rpc = vi.fn();
const from = vi.fn();
const anonFrom = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ db: async () => ({ rpc, from }), anonDb: () => ({ from: anonFrom }) }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: any) => fn, revalidateTag: vi.fn() }));
import { revalidateTag } from "next/cache";

/** Chainable, awaitable query builder that resolves to `result`. */
function chain(result: any, calls: any[] = []) {
  const q: any = new Proxy(() => {}, {
    get(_t, prop) {
      if (prop === "then") return (res: any) => Promise.resolve(result).then(res);
      return (...args: any[]) => {
        calls.push([prop, args]);
        return q;
      };
    },
  });
  return q;
}

const goodDoc = {
  name: { en: "Shop", zh: "店" },
  theme: { primary: "#112233", dark: false },
  blocks: [{ id: "a1", type: "hero", data: { title: { en: "Hi", zh: "你好" } } }],
};
const lead = { slug: "s", name: "N", contact: "c", message: "m", lang: "en" as const };
const logRow = { slug: "s", question: "q", answer: "a", answered: true, lang: "en" as const };

async function load(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  return await import("@/lib/store");
}

beforeEach(() => {
  rpc.mockReset();
  from.mockReset();
  anonFrom.mockReset();
  vi.mocked(revalidateTag).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("store: production without SERVER_TOKEN fails closed", () => {
  const env = { NODE_ENV: "production", SERVER_TOKEN: "" };
  it("addLead returns failed with no DB call", async () => {
    const s = await load(env);
    expect(await s.addLead(lead, "1.2.3.4")).toBe("failed");
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("chatTake returns limit with no DB call", async () => {
    const s = await load(env);
    expect(await s.chatTake("s", "ip")).toBe("limit");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("logChat makes no DB call", async () => {
    const s = await load(env);
    await s.logChat(logRow);
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("store: with SERVER_TOKEN", () => {
  const env = { NODE_ENV: "production", SERVER_TOKEN: "tok" };
  it("addLead calls guest_add_lead with p_token and maps results", async () => {
    const s = await load(env);
    rpc.mockResolvedValue({ data: "ok", error: null });
    expect(await s.addLead(lead, "9.9.9.9")).toBe("ok");
    expect(rpc).toHaveBeenCalledWith("guest_add_lead", expect.objectContaining({ p_token: "tok", p_slug: "s", p_ip: "9.9.9.9" }));
    for (const d of ["ip", "limit"]) {
      rpc.mockResolvedValue({ data: d, error: null });
      expect(await s.addLead(lead, "x")).toBe(d);
    }
    for (const bad of [{ data: "weird", error: null }, { data: null, error: null }, { data: true, error: null }, { data: "ok", error: { message: "x" } }]) {
      rpc.mockResolvedValue(bad);
      expect(await s.addLead(lead, "x")).toBe("failed");
    }
    expect(from).not.toHaveBeenCalled();
  });
  it("chatTake calls guest_chat_take with p_token and maps results", async () => {
    const s = await load(env);
    rpc.mockResolvedValue({ data: "ok", error: null });
    expect(await s.chatTake("s", "ip1")).toBe("ok");
    expect(rpc).toHaveBeenCalledWith("guest_chat_take", { p_token: "tok", p_slug: "s", p_ip: "ip1" });
    rpc.mockResolvedValue({ data: "ip", error: null });
    expect(await s.chatTake("s", "x")).toBe("ip");
    for (const bad of [{ data: "limit", error: null }, { data: "garbage", error: null }, { data: null, error: null }, { data: true, error: null }, { data: "ok", error: { message: "x" } }]) {
      rpc.mockResolvedValue(bad);
      expect(await s.chatTake("s", "x")).toBe("limit");
    }
  });
  it("logChat calls guest_log_chat with p_token", async () => {
    const s = await load(env);
    rpc.mockResolvedValue({ data: null, error: null });
    await s.logChat(logRow);
    expect(rpc).toHaveBeenCalledWith("guest_log_chat", expect.objectContaining({ p_token: "tok", p_slug: "s", p_question: "q" }));
    expect(from).not.toHaveBeenCalled();
  });
});

describe("store: no token outside production uses direct writes", () => {
  const env = { NODE_ENV: "test", SERVER_TOKEN: "" };
  it("addLead inserts into leads", async () => {
    const s = await load(env);
    const calls: any[] = [];
    from.mockReturnValue(chain({ error: null }, calls));
    expect(await s.addLead(lead, "x")).toBe("ok");
    expect(from).toHaveBeenCalledWith("leads");
    expect(rpc).not.toHaveBeenCalled();
    from.mockReturnValue(chain({ error: { message: "x" } }));
    expect(await s.addLead(lead, "x")).toBe("failed");
  });
  it("chatTake uses chat_take and maps non-true to limit", async () => {
    const s = await load(env);
    rpc.mockResolvedValue({ data: true, error: null });
    expect(await s.chatTake("s", "x")).toBe("ok");
    expect(rpc).toHaveBeenCalledWith("chat_take", { p_slug: "s" });
    rpc.mockResolvedValue({ data: false, error: null });
    expect(await s.chatTake("s", "x")).toBe("limit");
  });
});

describe("store: publish", () => {
  it("setPublished returns invalid for a bad draft, without upserting", async () => {
    const s = await load({ NODE_ENV: "test", SERVER_TOKEN: "" });
    const upsert = vi.fn();
    from.mockImplementation((t: string) =>
      t === "sites" ? chain({ data: { draft: { name: { en: "x" }, theme: {}, blocks: [] } }, error: null }) : { upsert },
    );
    expect(await s.setPublished("s", true)).toBe("invalid");
    expect(upsert).not.toHaveBeenCalled();
  });
  it("setPublished returns ok for a good draft and upserts the parsed doc", async () => {
    const s = await load({ NODE_ENV: "test", SERVER_TOKEN: "" });
    const upsert = vi.fn().mockResolvedValue({ error: null });
    from.mockImplementation((t: string) => (t === "sites" ? chain({ data: { draft: goodDoc }, error: null }) : { upsert }));
    expect(await s.setPublished("s", true)).toBe("ok");
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ slug: "s", doc: expect.objectContaining({ name: goodDoc.name }) }));
  });
  it("setPublished returns failed when the site is missing or upsert errors", async () => {
    const s = await load({ NODE_ENV: "test", SERVER_TOKEN: "" });
    from.mockReturnValue(chain({ data: null, error: null }));
    expect(await s.setPublished("s", true)).toBe("failed");
  });
  it("setPublished(false) deletes the public copy", async () => {
    const s = await load({ NODE_ENV: "test", SERVER_TOKEN: "" });
    from.mockReturnValue(chain({ error: null }));
    expect(await s.setPublished("s", false)).toBe("ok");
    expect(from).toHaveBeenCalledWith("published_sites");
    from.mockReturnValue(chain({ error: { message: "x" } }));
    expect(await s.setPublished("s", false)).toBe("failed");
  });
  it("getPublished parses the stored doc via the anon client, and returns null for a malformed one", async () => {
    const s = await load({ NODE_ENV: "test", SERVER_TOKEN: "" });
    anonFrom.mockReturnValue(chain({ data: { doc: goodDoc }, error: null }));
    expect((await s.getPublished("s"))?.name).toEqual(goodDoc.name);
    expect(anonFrom).toHaveBeenCalledWith("published_sites");
    expect(from).not.toHaveBeenCalled();
    anonFrom.mockReturnValue(chain({ data: { doc: { name: "bad" } }, error: null }));
    expect(await s.getPublished("s")).toBeNull();
    anonFrom.mockReturnValue(chain({ data: null, error: null }));
    expect(await s.getPublished("s")).toBeNull();
  });
});

describe("store: readers throw on database errors", () => {
  const env = { NODE_ENV: "test", SERVER_TOKEN: "" };
  const boom = { data: null, error: { message: "db down" } };
  it("getPublished throws instead of returning null", async () => {
    const s = await load(env);
    anonFrom.mockReturnValue(chain(boom));
    await expect(s.getPublished("s")).rejects.toThrow("db down");
  });
  it("listLeads throws instead of returning []", async () => {
    const s = await load(env);
    from.mockReturnValue(chain(boom));
    await expect(s.listLeads("s")).rejects.toThrow("db down");
    from.mockReturnValue(chain({ data: [{ id: "1", created_at: "t" }], error: null }));
    expect(await s.listLeads("s")).toEqual([expect.objectContaining({ id: "1", createdAt: "t" })]);
  });
  it("listChatLogs throws instead of returning []", async () => {
    const s = await load(env);
    from.mockReturnValue(chain(boom));
    await expect(s.listChatLogs("s")).rejects.toThrow("db down");
  });
  it("listPublishedSlugs uses the anon client", async () => {
    const s = await load(env);
    anonFrom.mockReturnValue(chain({ data: [{ slug: "a", published_at: "t" }], error: null }));
    expect(await s.listPublishedSlugs()).toEqual([{ slug: "a", publishedAt: "t" }]);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("store: public copy cache is invalidated", () => {
  const env = { NODE_ENV: "test", SERVER_TOKEN: "" };
  const expectRevalidated = () => expect(revalidateTag).toHaveBeenCalledWith("site:s", { expire: 0 });
  it("publishedTag is site:<slug>", async () => {
    expect((await load(env)).publishedTag("s")).toBe("site:s");
  });
  it("on publish, only when the upsert succeeds", async () => {
    const s = await load(env);
    const upsert = vi.fn().mockResolvedValue({ error: { message: "x" } });
    from.mockImplementation((t: string) => (t === "sites" ? chain({ data: { draft: goodDoc }, error: null }) : { upsert }));
    expect(await s.setPublished("s", true)).toBe("failed");
    expect(revalidateTag).not.toHaveBeenCalled();
    upsert.mockResolvedValue({ error: null });
    expect(await s.setPublished("s", true)).toBe("ok");
    expectRevalidated();
  });
  it("on unpublish, only when the delete succeeds", async () => {
    const s = await load(env);
    from.mockReturnValue(chain({ error: { message: "x" } }));
    await s.setPublished("s", false);
    expect(revalidateTag).not.toHaveBeenCalled();
    from.mockReturnValue(chain({ error: null }));
    await s.setPublished("s", false);
    expectRevalidated();
  });
  it("on delete, only when a row was deleted", async () => {
    const s = await load(env);
    from.mockReturnValue(chain({ data: [], error: null }));
    expect(await s.deleteSite("s")).toBe(false);
    expect(revalidateTag).not.toHaveBeenCalled();
    from.mockReturnValue(chain({ data: [{ slug: "s" }], error: null }));
    expect(await s.deleteSite("s")).toBe(true);
    expectRevalidated();
  });
});

describe("store: misconfiguration is logged, results unchanged", () => {
  const env = { NODE_ENV: "production", SERVER_TOKEN: "short-secret-token" };
  const logged = () => vi.mocked(console.error).mock.calls.map((c) => c.join(" ")).join("\n");
  it("warns at load when the token is shorter than 32, without revealing it", async () => {
    await load(env);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("shorter than 32"));
    expect(logged()).not.toContain("short-secret-token");
  });
  it("does not warn at load for a 32+ char token", async () => {
    await load({ NODE_ENV: "production", SERVER_TOKEN: "x".repeat(32) });
    expect(console.error).not.toHaveBeenCalled();
  });
  it("addLead logs on denied and on error", async () => {
    const s = await load(env);
    vi.mocked(console.error).mockClear();
    rpc.mockResolvedValue({ data: "denied", error: null });
    expect(await s.addLead(lead, "x")).toBe("failed");
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("guest_add_lead denied"));
    vi.mocked(console.error).mockClear();
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect(await s.addLead(lead, "x")).toBe("failed");
    expect(console.error).toHaveBeenCalledWith("guest_add_lead failed", "boom");
    expect(logged()).not.toContain("short-secret-token");
  });
  it("chatTake logs on denied and on error, not on a normal limit", async () => {
    const s = await load(env);
    vi.mocked(console.error).mockClear();
    rpc.mockResolvedValue({ data: "limit", error: null });
    expect(await s.chatTake("s", "x")).toBe("limit");
    expect(console.error).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ data: "denied", error: null });
    expect(await s.chatTake("s", "x")).toBe("limit");
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("guest_chat_take denied"));
    vi.mocked(console.error).mockClear();
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect(await s.chatTake("s", "x")).toBe("limit");
    expect(console.error).toHaveBeenCalledWith("guest_chat_take failed", "boom");
  });
  it("logChat logs on denied and on error and still resolves", async () => {
    const s = await load(env);
    vi.mocked(console.error).mockClear();
    rpc.mockResolvedValue({ data: "denied", error: null });
    await expect(s.logChat(logRow)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("guest_log_chat denied"));
    vi.mocked(console.error).mockClear();
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    await expect(s.logChat(logRow)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith("guest_log_chat failed", "boom");
  });
  it("setPublished logs a draft read error and still returns failed", async () => {
    const s = await load({ NODE_ENV: "test", SERVER_TOKEN: "" });
    from.mockReturnValue(chain({ data: null, error: { message: "boom" } }));
    expect(await s.setPublished("s", true)).toBe("failed");
    expect(console.error).toHaveBeenCalledWith("publish: draft read failed", "s", "boom");
  });
});
