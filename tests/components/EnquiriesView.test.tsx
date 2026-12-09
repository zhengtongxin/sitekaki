import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import EnquiriesView, { type LeadRow } from "@/components/EnquiriesView";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/LeadReply", () => ({ default: () => null }));

const NOW = "2026-12-09T00:00:00.000Z";
const ago = (d: number) => new Date(Date.parse(NOW) - d * 86_400_000).toISOString();
const row = (i: number, o: Partial<LeadRow> = {}): LeadRow => ({ id: `r${i}`, name: `Person ${i}`, contact: `p${i}@example.com`, message: `message ${i}`, lang: "en", createdAt: ago(i / 10), ...o });
const many = (n: number) => Array.from({ length: n }, (_, i) => row(i));
const view = (leads: LeadRow[], lang: "en" | "zh" = "en") => render(<EnquiriesView slug="s" siteName="Cafe" lang={lang} leads={leads} now={NOW} />);
const rowCount = () => screen.getAllByRole("row").length - 1;

describe("EnquiriesView list tools", () => {
  it("shows 20 at a time and focuses the first new row", async () => {
    const user = userEvent.setup();
    view(many(57));
    expect(rowCount()).toBe(20);
    expect(screen.getByText("Showing 20 of 57")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show 20 more" }));
    expect(rowCount()).toBe(40);
    expect(document.activeElement?.id).toBe("ow-lead-r20");
    await user.click(screen.getByRole("button", { name: "Show 17 more" }));
    expect(rowCount()).toBe(57);
    expect(screen.queryByRole("button", { name: /Show \d+ more/ })).toBeNull();
  });

  it("searches case-insensitively and announces the count", async () => {
    const user = userEvent.setup();
    view([row(1, { name: "Alice" }), row(2, { name: "Bob" }), row(3, { name: "陈小明" })]);
    await user.type(screen.getByRole("searchbox"), "  ALICE ");
    expect(rowCount()).toBe(1);
    expect(screen.getByRole("status")).toHaveTextContent("1 result");
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "小明");
    expect(rowCount()).toBe(1);
  });

  it("shows a distinct empty-result state and clears filters", async () => {
    const user = userEvent.setup();
    view(many(3));
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByRole("heading", { name: "Nothing matches" })).toBeInTheDocument();
    expect(screen.queryByText("No enquiries yet")).toBeNull();
    await user.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(rowCount()).toBe(3);
  });

  it("keeps the no-enquiries-yet state", () => {
    view([]);
    expect(screen.getByRole("heading", { name: "No enquiries yet" })).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("filters by source and language and notes the export", async () => {
    const user = userEvent.setup();
    view([row(1, { message: "[Chat] hi" }), row(2, { lang: "zh" }), row(3)]);
    expect(screen.queryByText("Export includes all enquiries")).toBeNull();
    await user.click(screen.getByRole("button", { name: "From chat" }));
    expect(rowCount()).toBe(1);
    expect(screen.getByText("Export includes all enquiries")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await user.click(within(screen.getByRole("group", { name: "Language" })).getByRole("button", { name: "中文" }));
    expect(rowCount()).toBe(1);
  });

  it("sorts oldest first", async () => {
    const user = userEvent.setup();
    view([row(1, { name: "Newer" }), row(50, { name: "Older" })]);
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Newer");
    await user.click(screen.getByRole("button", { name: "Oldest first" }));
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Older");
  });

  it("offers a same-contact chip that filters to that contact", async () => {
    const user = userEvent.setup();
    view([row(1, { contact: "A@x.com" }), row(2, { contact: "a@x.com" }), row(3, { contact: "+65 8123 4567" }), row(4, { contact: "81234567" }), row(5)]);
    const chips = screen.getAllByRole("button", { name: "2 messages from this contact" });
    expect(chips).toHaveLength(2);
    await user.click(chips[0]);
    expect(rowCount()).toBe(2);
  });

  it("notes the cap only when the list is full", () => {
    const { unmount } = view(many(500));
    expect(screen.getByText("Showing the most recent 500")).toBeInTheDocument();
    unmount();
    view(many(499));
    expect(screen.queryByText(/most recent/)).toBeNull();
  });

  it("is bilingual", () => {
    view(many(25), "zh");
    expect(screen.getByText("显示 20/25 条")).toBeInTheDocument();
  });
});
