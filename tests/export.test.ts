import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/store", () => ({
  getSite: vi.fn(async () => ({ slug: "shop" })),
  listLeads: vi.fn(async () => []),
}));
vi.mock("@/lib/supabase/server", () => ({ currentUser: vi.fn(async () => ({ id: "u1" })) }));

import * as store from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";
import { GET } from "@/app/api/sites/[slug]/leads/export/route";

const ctx = (slug = "shop") => ({ params: Promise.resolve({ slug }) });
const call = () => GET(new Request("https://sitekaki.test/api"), ctx());
const lead = (o: Record<string, string>) => ({
  id: "1", slug: "shop", name: "A", contact: "a@b.c", message: "hi", lang: "en", createdAt: "2026-01-01T00:00:00Z", ...o,
});

beforeEach(() => vi.clearAllMocks());

describe("leads export", () => {
  it("401 when signed out", async () => {
    vi.mocked(currentUser).mockResolvedValueOnce(null as never);
    expect((await call()).status).toBe(401);
  });

  it("404 when site missing", async () => {
    vi.mocked(store.getSite).mockResolvedValueOnce(null);
    expect((await call()).status).toBe(404);
  });

  it("escapes quotes and sends headers with BOM", async () => {
    vi.mocked(store.listLeads).mockResolvedValueOnce([lead({ message: 'say "hi", ok\nbye' })] as never);
    const res = await call();
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="shop-enquiries.csv"');
    expect(res.headers.get("cache-control")).toBe("no-store");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
    expect(text.slice(1).startsWith('"when","name","contact","message","lang"')).toBe(true);
    expect(text).toContain('"say ""hi"", ok\nbye"');
  });

  it("prefixes formula cells", async () => {
    vi.mocked(store.listLeads).mockResolvedValueOnce(
      [lead({ name: "=1+1", contact: "+65", message: "-x", lang: "@y" }), lead({ name: "\tt" })] as never,
    );
    const text = await (await call()).text();
    expect(text).toContain(`"'=1+1","'+65","'-x","'@y"`);
    expect(text).toContain(`"'\tt"`);
  });
});
