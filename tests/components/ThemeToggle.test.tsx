import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const THEME_KEY = "sk-theme";
// The component remembers the last click in module state (fallback for blocked storage), so each test gets a fresh copy.
let ThemeToggle: typeof import("@/components/ThemeToggle").default;

beforeEach(async () => {
  vi.resetModules();
  ThemeToggle = (await import("@/components/ThemeToggle")).default;
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});
afterEach(() => document.head.querySelectorAll("meta[name=theme-color]").forEach((m) => m.remove()));

describe("ThemeToggle", () => {
  it("cycles System -> Light -> Dark -> System, writing localStorage and data-theme", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle lang="en" />);
    const btn = () => screen.getByRole("button");
    expect(btn()).toHaveAccessibleName("Theme: System (switch to Light)");
    expect(localStorage.getItem(THEME_KEY)).toBeNull();

    await user.click(btn());
    expect(btn()).toHaveAccessibleName("Theme: Light (switch to Dark)");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");

    await user.click(btn());
    expect(btn()).toHaveAccessibleName("Theme: Dark (switch to System)");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");

    await user.click(btn());
    expect(btn()).toHaveAccessibleName("Theme: System (switch to Light)");
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(document.documentElement).not.toHaveAttribute("data-theme");
  });

  it("starts from the stored choice", () => {
    localStorage.setItem(THEME_KEY, "dark");
    render(<ThemeToggle lang="en" />);
    expect(screen.getByRole("button")).toHaveAccessibleName("Theme: Dark (switch to System)");
  });

  it("menu variant shows all three as pressed-state buttons", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle lang="en" variant="menu" />);
    expect(screen.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Dark" }));
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("keeps the browser bar colour in step with an explicit choice", async () => {
    document.head.insertAdjacentHTML("beforeend", '<meta name="theme-color" content="#fff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#000" media="(prefers-color-scheme: dark)">');
    const user = userEvent.setup();
    render(<ThemeToggle lang="en" variant="menu" />);
    await user.click(screen.getByRole("button", { name: "Dark" }));
    const metas = document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]");
    expect(Array.from(metas).map((m) => m.content)).toEqual(["#121419", "#121419"]);
    expect(metas[0]).not.toHaveAttribute("media");
    await user.click(screen.getByRole("button", { name: "Light" }));
    expect(Array.from(metas).map((m) => m.content)).toEqual(["#f3f4f6", "#f3f4f6"]);
    await user.click(screen.getByRole("button", { name: "System" }));
    expect(Array.from(metas).map((m) => m.getAttribute("media"))).toEqual(["(prefers-color-scheme: light)", "(prefers-color-scheme: dark)"]);
    expect(Array.from(metas).map((m) => m.content)).toEqual(["#f3f4f6", "#121419"]);
  });

  it("does nothing to the browser bar when the page has no theme-color meta", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle lang="en" variant="menu" />);
    await user.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.querySelectorAll("meta[name=theme-color]")).toHaveLength(0);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("speaks Chinese", () => {
    localStorage.setItem(THEME_KEY, "dark");
    render(<ThemeToggle lang="zh" />);
    expect(screen.getByRole("button")).toHaveAccessibleName("外观: 深色 (切换为 跟随系统)");
  });
});
