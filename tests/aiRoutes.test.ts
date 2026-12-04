import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/store", () => ({
  aiTake: vi.fn(async () => true),
  getSite: vi.fn(),
  listChatLogs: vi.fn(async () => []),
  listLeads: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ currentUser: vi.fn() }));
vi.mock("@/lib/ai", () => ({ rewriteSection: vi.fn() }));
vi.mock("@/lib/copilot", () => ({ copilot: vi.fn() }));
vi.mock("@/lib/review", () => ({ reviewSite: vi.fn() }));
vi.mock("@/lib/replyDraft", () => ({ draftReply: vi.fn() }));

import { rewriteSection } from "@/lib/ai";
import { copilot } from "@/lib/copilot";
import { reviewSite } from "@/lib/review";
import { draftReply } from "@/lib/replyDraft";
import * as store from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { POST as aiPOST } from "@/app/api/sites/[slug]/ai/route";
import { POST as copilotPOST } from "@/app/api/sites/[slug]/copilot/route";
import { POST as checkPOST } from "@/app/api/sites/[slug]/check/route";
import { POST as replyPOST } from "@/app/api/sites/[slug]/leads/reply/route";

const HOST = "sitekaki.test";
const req = (body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://${HOST}/api`, {
    method: "POST",
    headers: { origin: `https://${HOST}`, host: HOST, "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const foreign = { origin: "https://evil.test" };
const ctx = { params: Promise.resolve({ slug: "shop" }) };
const draft = {
  name: { en: "Shop", zh: "店" },
  theme: { primary: "#112233", dark: false },
  blocks: [{ id: "a1", type: "hero", data: { title: { en: "Hi", zh: "你好" } } }],
};
const lead = { id: "L1", name: "Ann", message: "Hello" };

type Handler = (r: Request, c: typeof ctx) => Promise<Response>;
interface Case {
  name: string;
  post: Handler;
  good: unknown;
  bad?: unknown; // body that must be rejected with 400 before any allowance is spent
  model: ReturnType<typeof vi.fn>;
  ok: (j: unknown) => void;
}
const cases: Case[] = [
  {
    name: "ai",
    post: aiPOST,
    good: { type: "hero", instruction: "shorter", data: { title: { en: "Hi", zh: "你好" } } },
    bad: { type: "nope", instruction: "shorter", data: {} },
    model: vi.mocked(rewriteSection) as never,
    ok: (j) => expect(j).toEqual({ data: { title: "x" } }),
  },
  {
    name: "copilot",
    post: copilotPOST,
    good: { message: "make it blue" },
    bad: { message: "   " },
    model: vi.mocked(copilot) as never,
    ok: (j) => expect(j).toEqual({ reply: "ok", ops: [] }),
  },
  {
    name: "check",
    post: checkPOST,
    good: { doc: draft },
    model: vi.mocked(reviewSite) as never,
    ok: (j) => expect(j).toEqual({ issues: [] }),
  },
  {
    name: "leads/reply",
    post: replyPOST,
    good: { id: "L1" },
    bad: {},
    model: vi.mocked(draftReply) as never,
    ok: (j) => expect(j).toEqual({ draft: "Hi Ann" }),
  },
];

let userN = 0;
beforeEach(() => {
  vi.clearAllMocks();
  // A fresh user per test keeps the in-memory rate limit from leaking between cases.
  vi.mocked(currentUser).mockResolvedValue({ id: `u${++userN}` } as never);
  vi.mocked(store.getSite).mockResolvedValue({ slug: "shop", draft, published: null } as never);
  vi.mocked(store.aiTake).mockResolvedValue(true);
  vi.mocked(store.listLeads).mockResolvedValue([lead] as never);
  vi.mocked(rewriteSection).mockResolvedValue({ title: "x" } as never);
  vi.mocked(copilot).mockResolvedValue({ reply: "ok", ops: [] });
  vi.mocked(reviewSite).mockResolvedValue([]);
  vi.mocked(draftReply).mockResolvedValue("Hi Ann");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe.each(cases)("POST $name", ({ post, good, bad, model, ok }) => {
  it("403 for a foreign origin, before auth", async () => {
    expect((await post(req(good, foreign), ctx)).status).toBe(403);
    expect(currentUser).not.toHaveBeenCalled();
    expect(store.aiTake).not.toHaveBeenCalled();
    expect(model).not.toHaveBeenCalled();
  });
  it("401 when signed out", async () => {
    vi.mocked(currentUser).mockResolvedValueOnce(null as never);
    expect((await post(req(good), ctx)).status).toBe(401);
    expect(store.aiTake).not.toHaveBeenCalled();
  });
  it("404 for an unknown site", async () => {
    vi.mocked(store.getSite).mockResolvedValueOnce(null as never);
    expect((await post(req(good), ctx)).status).toBe(404);
    expect(store.aiTake).not.toHaveBeenCalled();
  });
  if (bad !== undefined) {
    it("400 for a bad body without spending allowance", async () => {
      expect((await post(req(bad), ctx)).status).toBe(400);
      expect(store.aiTake).not.toHaveBeenCalled();
      expect(model).not.toHaveBeenCalled();
    });
  }
  it("429 when the allowance is spent", async () => {
    vi.mocked(store.aiTake).mockResolvedValueOnce(false);
    expect((await post(req(good), ctx)).status).toBe(429);
    expect(model).not.toHaveBeenCalled();
  });
  it("502 when the model throws", async () => {
    model.mockRejectedValueOnce(new Error("boom"));
    expect((await post(req(good), ctx)).status).toBe(502);
  });
  it("200 on the happy path", async () => {
    const res = await post(req(good), ctx);
    expect(res.status).toBe(200);
    ok(await res.json());
    expect(store.aiTake).toHaveBeenCalledTimes(1);
  });
});

describe("leads/reply specifics", () => {
  it("404 for an unknown lead without spending allowance", async () => {
    expect((await replyPOST(req({ id: "nope" }), ctx)).status).toBe(404);
    expect(store.aiTake).not.toHaveBeenCalled();
  });
});

describe("ai/copilot specifics", () => {
  it("ai: 400 for missing instruction or oversized data", async () => {
    const d = { title: { en: "Hi", zh: "你好" } };
    expect((await aiPOST(req({ type: "hero", instruction: " ", data: d }), ctx)).status).toBe(400);
    expect((await aiPOST(req({ type: "hero", instruction: "x", data: { a: "y".repeat(61_000) } }), ctx)).status).toBe(400);
    expect(store.aiTake).not.toHaveBeenCalled();
  });
  it("copilot: 400 for a non-JSON body", async () => {
    const r = new Request(`https://${HOST}/api`, { method: "POST", headers: { origin: `https://${HOST}`, host: HOST }, body: "nope" });
    expect((await copilotPOST(r, ctx)).status).toBe(400);
    expect(store.aiTake).not.toHaveBeenCalled();
  });
});
