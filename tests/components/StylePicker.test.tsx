import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import StylePicker from "@/components/builder/StylePicker";
import type { Theme } from "@/lib/types";

const theme = (over: Partial<Theme> = {}) => ({ primary: "#0f766e", ...over }) as Theme;

describe("StylePicker", () => {
  it("each choice is a radio group with one checked, tabbable option", () => {
    render(<StylePicker theme={theme()} uiLang="en" onChange={vi.fn()} />);
    for (const name of ["Font", "Corners", "Welcome banner"]) {
      const group = screen.getByRole("radiogroup", { name });
      const radios = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]'));
      expect(radios).toHaveLength(3);
      expect(radios.filter((r) => r.getAttribute("aria-checked") === "true")).toHaveLength(1);
      expect(radios.filter((r) => r.tabIndex === 0)).toHaveLength(1);
    }
    // defaults: sans, soft, wash
    expect(screen.getByRole("radio", { name: "Clean" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Soft" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Soft tint" })).toBeChecked();
  });

  it("arrow keys move the selection (wrapping) and call onChange with whitelisted values", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StylePicker theme={theme()} uiLang="en" onChange={onChange} />);
    const clean = screen.getByRole("radio", { name: "Clean" });
    clean.focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith({ font: "serif" });
    expect(screen.getByRole("radio", { name: "Classic" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(onChange).toHaveBeenLastCalledWith({ font: "rounded" });
    await user.keyboard("{Home}");
    expect(onChange).toHaveBeenLastCalledWith({ font: "sans" });
    await user.keyboard("{End}");
    expect(onChange).toHaveBeenLastCalledWith({ font: "rounded" });
  });

  it("corners and banner groups report their own keys and values", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StylePicker theme={theme({ radius: "sharp", hero: "plain" })} uiLang="en" onChange={onChange} />);
    screen.getByRole("radio", { name: "Sharp" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(onChange).toHaveBeenLastCalledWith({ radius: "soft" });
    screen.getByRole("radio", { name: "Plain" }).focus();
    await user.keyboard("{ArrowUp}");
    expect(onChange).toHaveBeenLastCalledWith({ hero: "solid" });
    await user.click(screen.getByRole("radio", { name: "Round" }));
    expect(onChange).toHaveBeenLastCalledWith({ radius: "round" });
    const allowed = new Set(["sans", "serif", "rounded", "sharp", "soft", "round", "wash", "solid", "plain"]);
    for (const [patch] of onChange.mock.calls) for (const v of Object.values(patch)) expect(allowed.has(v as string)).toBe(true);
  });

  it("other keys do nothing", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StylePicker theme={theme()} uiLang="en" onChange={onChange} />);
    screen.getByRole("radio", { name: "Clean" }).focus();
    await user.keyboard("a{Tab}");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("colour swatches are toggle buttons that pass a preset hex", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StylePicker theme={theme()} uiLang="en" onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Teal" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Blue" }));
    expect(onChange).toHaveBeenCalledWith({ primary: "#2563eb" });
  });

  it("warns when the brand colour is too light for white text", () => {
    const { rerender } = render(<StylePicker theme={theme()} uiLang="en" onChange={vi.fn()} />);
    expect(screen.queryByRole("status")).toBeNull();
    rerender(<StylePicker theme={theme({ primary: "#ffee00" })} uiLang="en" onChange={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent(/too light/);
  });
});
