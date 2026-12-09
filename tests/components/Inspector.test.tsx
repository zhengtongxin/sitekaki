import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import FieldsEditor from "@/components/builder/Inspector";
import type { Field } from "@/lib/blocks";

/* eslint-disable @typescript-eslint/no-explicit-any */

const l = (en: string, zh: string) => ({ en, zh });
const FIELDS: Field[] = [
  { key: "title", label: l("Heading", "标题"), kind: "text" },
  {
    key: "items",
    label: l("Services", "服务项目"),
    kind: "list",
    itemLabel: l("Service", "服务"),
    fields: [{ key: "name", label: l("Name", "名称"), kind: "text" }],
    newItem: () => ({ name: l("New service", "新服务") }),
  },
];
const item = (id: string, en: string, zh = en) => ({ id, name: { en, zh } });

/** Holds the data in state like the builder does, and records every onChange call. */
function Harness({ initial, onChange }: { initial: Record<string, any>; onChange: (k: string, v: any) => void }) {
  const [data, setData] = useState(initial);
  return (
    <FieldsEditor
      slug="shop"
      fields={FIELDS}
      uiLang="en"
      idPrefix="t"
      data={data}
      onChange={(k, v) => {
        onChange(k, v);
        setData((d) => ({ ...d, [k]: v }));
      }}
    />
  );
}

const three = () => ({ title: { en: "T", zh: "T" }, items: [item("a", "Alpha"), item("b", "Beta"), item("c", "Gamma")] });
const names = (call: any[]) => call[1].map((x: any) => x.id).join("");

describe("Inspector list editor", () => {
  it("items start expanded for short lists, collapsed for long ones, and toggle", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Harness initial={three()} onChange={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: "Alpha" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).not.toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    unmount();

    const many = { items: ["a", "b", "c", "d"].map((x) => item(x, x.toUpperCase())) };
    render(<Harness initial={many} onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "A" })).toHaveAttribute("aria-expanded", "false");
  });

  it("move down reorders, calls onChange with the new order and keeps focus on the same control", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={three()} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Move down: Alpha" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toBe("items");
    expect(names(onChange.mock.calls[0])).toBe("bac");
    expect(screen.getByRole("button", { name: "Move down: Alpha" })).toHaveFocus();
  });

  it("when a move disables its own arrow, focus falls back to the opposite arrow", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={three()} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Move down: Beta" }));
    expect(names(onChange.mock.calls[0])).toBe("acb");
    // Beta is now last: its "down" is disabled, so focus falls back to "up".
    expect(screen.getByRole("button", { name: "Move down: Beta" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move up: Beta" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Move up: Beta" }));
    expect(names(onChange.mock.calls[1])).toBe("abc");
  });

  it("first item cannot move up, last cannot move down", () => {
    render(<Harness initial={three()} onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Move up: Alpha" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move down: Gamma" })).toBeDisabled();
  });

  it("remove drops the item and moves focus to the next item's header", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={three()} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Remove: Beta" }));
    expect(names(onChange.mock.calls[0])).toBe("ac");
    expect(screen.getByRole("button", { name: "Gamma" })).toHaveFocus();
  });

  it("removing the last item focuses the previous one; removing the only item focuses Add", async () => {
    const user = userEvent.setup();
    render(<Harness initial={{ items: [item("a", "Alpha"), item("b", "Beta")] }} onChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Remove: Beta" }));
    expect(screen.getByRole("button", { name: "Alpha" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Remove: Alpha" }));
    expect(screen.getByRole("button", { name: /^\+ Add/ })).toHaveFocus();
  });

  it("add appends a new item, opens it and focuses its first field", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={three()} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: /^\+ Add/ }));
    const list = onChange.mock.calls[0][1];
    expect(list).toHaveLength(4);
    expect(list[3].name).toEqual({ en: "New service", zh: "新服务" });
    const last = within(document.querySelector(`[data-row="${list[3].id}"]`) as HTMLElement);
    expect(last.getByRole("textbox", { name: /Name — EN/ })).toHaveFocus();
  });

  it("editing a field inside an item calls onChange with only that item changed", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={three()} onChange={onChange} />);
    const input = screen.getAllByRole("textbox", { name: "Name — EN" })[1];
    await user.type(input, "!");
    const last = onChange.mock.calls.at(-1)!;
    expect(last[1].map((x: any) => x.name.en)).toEqual(["Alpha", "Beta!", "Gamma"]);
  });
});

describe("Inspector text fields", () => {
  it("shows a counter only near the limit, and 'full' at the limit", () => {
    const { rerender } = render(<FieldsEditor slug="s" fields={FIELDS.slice(0, 1)} uiLang="en" idPrefix="t" data={{ title: { en: "x".repeat(300), zh: "" } }} onChange={vi.fn()} />);
    expect(screen.queryByText(/characters/)).toBeNull();
    rerender(<FieldsEditor slug="s" fields={FIELDS.slice(0, 1)} uiLang="en" idPrefix="t" data={{ title: { en: "x".repeat(400), zh: "" } }} onChange={vi.fn()} />);
    expect(screen.getByText("400 / 500 characters")).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
    rerender(<FieldsEditor slug="s" fields={FIELDS.slice(0, 1)} uiLang="en" idPrefix="t" data={{ title: { en: "x".repeat(500), zh: "" } }} onChange={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("500 / 500 characters");
  });

  it("marks the language that is empty while the other has text, and links it by aria-describedby", () => {
    render(<FieldsEditor slug="s" fields={FIELDS.slice(0, 1)} uiLang="en" idPrefix="t" data={{ title: { en: "Hello", zh: "" } }} onChange={vi.fn()} />);
    const zh = screen.getByRole("textbox", { name: "Heading — 中文" });
    const marker = screen.getByText("Missing");
    expect(zh).toHaveAccessibleDescription("Missing");
    expect(marker.id).toBe(zh.getAttribute("aria-describedby"));
    expect(screen.getByRole("textbox", { name: "Heading — EN" })).not.toHaveAttribute("aria-describedby");
  });

  it("shows no marker when both languages are empty", () => {
    render(<FieldsEditor slug="s" fields={FIELDS.slice(0, 1)} uiLang="en" idPrefix="t" data={{ title: { en: "", zh: "" } }} onChange={vi.fn()} />);
    expect(screen.queryByText("Missing")).toBeNull();
  });
});
