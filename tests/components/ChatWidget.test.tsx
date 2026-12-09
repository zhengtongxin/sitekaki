import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ChatWidget from "@/components/site/ChatWidget";

/** The conversation log (the polite live region repeats replies for screen readers, so queries are scoped). */
const log = () => within(screen.getByRole("log"));
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  // jsdom has no Element.scrollTo (the panel scrolls its log to the bottom).
  Element.prototype.scrollTo = vi.fn() as never;
  window.sessionStorage.clear();
});

async function openChat(props: Partial<React.ComponentProps<typeof ChatWidget>> = {}) {
  const user = userEvent.setup();
  render(<ChatWidget slug="shop" lang="en" greeting="Hi there" {...props} />);
  const launcher = screen.getByRole("button", { name: /Ask us/ });
  await user.click(launcher);
  const dialog = await screen.findByRole("dialog");
  return { user, launcher, dialog, input: screen.getByRole("textbox", { name: "Type your question…" }) as HTMLTextAreaElement };
}

describe("ChatWidget", () => {
  it("launcher opens the panel (loaded on demand) and moves focus to the input", async () => {
    render(<ChatWidget slug="shop" lang="en" greeting="Hi there" />);
    const launcher = screen.getByRole("button", { name: /Ask us/ });
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.setup().click(launcher);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Hi there");
    expect(launcher).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Type your question…" })).toHaveFocus());
  });

  it("Escape closes the panel and returns focus to the launcher", async () => {
    const { user, launcher } = await openChat();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(launcher).toHaveFocus();
    expect(launcher).toHaveAttribute("aria-expanded", "false");
  });

  it("Enter sends the message; Shift+Enter only adds a line", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply({ reply: "We open at nine." }));
    vi.stubGlobal("fetch", fetchMock);
    const { user, input } = await openChat();
    await user.type(input, "Hours?{Shift>}{Enter}{/Shift}more");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(input.value).toBe("Hours?\nmore");
    await user.type(input, "{Enter}");
    await log().findByText("We open at nine.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/sites/shop/chat");
    expect(JSON.parse(init.body)).toMatchObject({ message: "Hours?\nmore", lang: "en" });
    expect(input).toHaveValue("");
  });

  it("a failed request shows 'Try again', which resends once", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(reply({ reply: "Back online." }));
    vi.stubGlobal("fetch", fetchMock);
    const { user, input } = await openChat();
    await user.type(input, "Hello{Enter}");
    const retry = await screen.findByRole("button", { name: /Try again/ });
    expect(screen.getAllByText("Not sent. Check your connection.").length).toBeGreaterThan(0);
    await user.click(retry);
    await log().findByText("Back online.");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).message).toBe("Hello");
    expect(screen.queryByRole("button", { name: /Try again/ })).toBeNull();
    // the original failed bubble was replaced, not duplicated
    expect(log().getAllByText("Hello")).toHaveLength(1);
  });

  it("renders a link in the assistant text as an anchor with rel noopener", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ reply: "See https://example.com/menu for details." })));
    const { user, input } = await openChat();
    await user.type(input, "menu?{Enter}");
    const a = await screen.findByRole("link", { name: "https://example.com/menu" });
    expect(a).toHaveAttribute("href", "https://example.com/menu");
    expect(a.getAttribute("rel")).toContain("noopener");
    expect(a).toHaveAttribute("target", "_blank");
  });

  it("HTML in a reply stays text", async () => {
    const evil = '<img src=x onerror="alert(1)"><b>bold</b>';
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ reply: evil })));
    const { user, input, dialog } = await openChat();
    await user.type(input, "hi{Enter}");
    await log().findByText(/<b>bold<\/b>/);
    expect(dialog.querySelector("img")).toBeNull();
    expect(dialog.querySelector(".s-chat-log b")).toBeNull();
  });

  it("keeps the conversation when closed and reopened", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ reply: "Answer one." })));
    const { user, launcher, input } = await openChat();
    await user.type(input, "Q1{Enter}");
    await log().findByText("Answer one.");
    await user.click(launcher);
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(launcher);
    expect(await log().findByText("Answer one.")).toBeInTheDocument();
  });
});
