import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "./SiteHeader";

const push = vi.hoisted(() => vi.fn());
const pathname = vi.hoisted(() => ({ value: "/portfolio" }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.value,
  useRouter: () => ({ push }),
}));

afterEach(() => {
  cleanup();
  push.mockReset();
  pathname.value = "/portfolio";
});

describe("SiteHeader accessibility", () => {
  it("toggles the mobile navigation disclosure and closes it on Escape", () => {
    render(<SiteHeader login={null} signIn={false} />);
    const toggle = screen.getByRole("button", { name: "Open Menu" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-controls")).toBe("main-nav");

    fireEvent.click(toggle);
    const closeToggle = screen.getByRole("button", { name: "Close menu" });
    expect(closeToggle.getAttribute("aria-expanded")).toBe("true");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Open Menu" }).getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);
  });

  it("hides shortcut hint text from the Search button accessible name", () => {
    render(<SiteHeader login={null} signIn={false} />);
    const search = screen.getByRole("button", { name: "Search pages" });
    const kbd = search.querySelector("kbd");
    expect(kbd?.getAttribute("aria-hidden")).toBe("true");
  });

  it("opens the command palette with combobox/listbox semantics and closes cleanly", () => {
    render(<SiteHeader login={null} signIn={false} />);
    const search = screen.getByRole("button", { name: "Search pages" });
    fireEvent.click(search);

    const dialog = screen.getByRole("dialog", { name: "Search" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const input = screen.getByRole("combobox", { name: "Search pages" });
    expect(input.getAttribute("aria-controls")).toBe("command-palette-list");
    expect(input.getAttribute("aria-activedescendant")).toBe("command-option-0");
    expect(screen.getByRole("listbox", { name: "Pages" })).toBeTruthy();
    expect(screen.getAllByRole("option").length).toBeGreaterThan(0);

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(search);
  });
});
