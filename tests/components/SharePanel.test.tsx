import { useRef, useState } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import SharePanel, { ShareButton } from "@/components/SharePanel";

const urlOf = () => (screen.getByLabelText("Your site address") as HTMLInputElement).value;

function Host({ onClose = vi.fn() }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={ref} onClick={() => setOpen(true)}>opener</button>
      {open && <SharePanel slug="demo" host="localhost:3000" name="Ana's Café & Co" lang="en" onClose={() => { onClose(); setOpen(false); }} />}
    </>
  );
}

describe("SharePanel", () => {
  it("copy writes the address to the clipboard and announces it", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    // user-event installs its own clipboard stub on navigator; override its writeText after setup.
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<SharePanel slug="demo" host="localhost:3000" name="Demo" lang="en" onClose={vi.fn()} />);
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith(urlOf());
    expect(urlOf()).toContain("demo");
    expect(status).toHaveTextContent("Link copied");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("announces a failure when the clipboard is refused", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) }, configurable: true });
    render(<SharePanel slug="demo" host="localhost:3000" name="Demo" lang="en" onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(screen.getByRole("status")).toHaveTextContent(/Could not copy/);
  });

  it("the WhatsApp link encodes the name and address, and opens safely", () => {
    render(<SharePanel slug="demo" host="localhost:3000" name="Ana's Café & Co" lang="en" onClose={vi.fn()} />);
    const a = screen.getByRole("link", { name: /WhatsApp/ });
    const href = a.getAttribute("href")!;
    expect(href.startsWith("https://wa.me/?text=")).toBe(true);
    expect(href.slice(href.indexOf("?") + 1)).not.toMatch(/[ &\n]/); // raw space, ampersand or newline would break the link
    expect(new URL(href).searchParams.get("text")).toBe(`Ana's Café & Co\n${urlOf()}`);
    expect(a).toHaveAttribute("target", "_blank");
    expect(a.getAttribute("rel")).toContain("noopener");
  });

  it("is a labelled modal dialog that takes focus and locks page scroll until closed", async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(screen.getByRole("button", { name: "opener" }));
    const dialog = screen.getByRole("dialog", { name: "Share your site" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("Escape closes and focus returns to the opener", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    const opener = screen.getByRole("button", { name: "opener" });
    await user.click(opener);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => { await new Promise((r) => setTimeout(r, 5)); });
    expect(opener).toHaveFocus();
  });

  it("Tab and Shift+Tab wrap inside the dialog", async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(screen.getByRole("button", { name: "opener" }));
    const dialog = screen.getByRole("dialog");
    const items = Array.from(dialog.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input"));
    const first = items[0];
    const last = items[items.length - 1];
    last.focus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
    // focus that has escaped the dialog is pulled back in
    screen.getByRole("button", { name: "opener" }).focus();
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("clicking the backdrop closes it, clicking inside does not", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<SharePanel slug="demo" host="localhost:3000" name="Demo" lang="en" onClose={onClose} />);
    await user.click(screen.getByRole("heading", { name: "Share your site" }));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole("dialog").parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ShareButton opens the panel", async () => {
    const user = userEvent.setup();
    render(<ShareButton slug="demo" host="localhost:3000" name="Demo" lang="en" />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: /Share/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
