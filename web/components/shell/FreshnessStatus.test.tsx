import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Freshness, SourceFreshness } from "@/lib/api";
import { FreshnessBanner, FreshnessMeta } from "./FreshnessStatus";

const src = (over: Partial<SourceFreshness> = {}): SourceFreshness => ({
  kind: "planning", system: "github", last_success_at: "2026-11-21T02:56:00Z",
  age_minutes: 4.0, consecutive_failures: 0, stale: false, stale_after_minutes: 10, ...over,
});

const make = (over: Partial<Freshness> = {}): Freshness => ({
  release: "acme:1.0.0", status: "fresh", as_of: "2026-11-21T02:51:00Z", checked_at: "2026-11-21T03:00:00Z",
  sources: [
    src({ kind: "planning", system: "jira", last_success_at: "2026-11-21T02:51:00Z", age_minutes: 9.0, stale_after_minutes: 70 }),
    src({ kind: "code", system: "github", last_success_at: "2026-11-21T02:57:00Z", age_minutes: 3.0, stale_after_minutes: 10 }),
  ],
  ...over,
});

afterEach(cleanup);

describe("FreshnessMeta and FreshnessBanner", () => {
  it("renders a quiet fresh pill and no banner when planning and code are both fresh", () => {
    const data = make();
    render(<><FreshnessMeta freshness={data} timeZone="UTC" /><FreshnessBanner freshness={data} timeZone="UTC" /></>);
    expect(screen.getByText("Updated 9 min ago")).toBeTruthy();
    expect(screen.getByText(/Data as of/)).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("renders a warning banner with distinct healthy and stale source chips", () => {
    const data = make({
      status: "stale", as_of: "2026-11-21T02:30:00Z",
      sources: [
        src({ kind: "planning", age_minutes: 2.0 }),
        src({ kind: "code", last_success_at: "2026-11-21T02:30:00Z", age_minutes: 30.0, consecutive_failures: 3, stale: true }),
      ],
    });
    render(<FreshnessBanner freshness={data} timeZone="UTC" />);
    const banner = screen.getByRole("status");
    expect(banner.textContent).toContain("Data as of 21 Nov, 02:30 UTC");
    expect(banner.textContent).toContain("Code (GitHub) has not synced since then");
    expect(banner.textContent).toContain("30 min ago · 3 failed polls in a row");

    const chips = screen.getAllByRole("listitem");
    expect(chips).toHaveLength(2);
    expect(chips[0].getAttribute("data-stale")).toBe("false");
    expect(chips[0].className).toContain("text-healthy");
    expect(chips[0].className).toContain("border-emerald-200");
    expect(chips[1].getAttribute("data-stale")).toBe("true");
    expect(chips[1].className).toContain("text-warning");
    expect(chips[1].className).toContain("border-amber-400");
  });

  it("warns about a missing code stream even when status=fresh", () => {
    const data = make({
      status: "fresh", as_of: "2026-11-21T02:56:00Z",
      sources: [src({ kind: "planning", system: "gitlab" })],
    });
    render(<><FreshnessMeta freshness={data} timeZone="UTC" /><FreshnessBanner freshness={data} timeZone="UTC" /></>);
    expect(screen.queryByText(/Updated/)).toBeNull();
    const banner = screen.getByRole("status");
    expect(banner.textContent).toContain("No code sync recorded yet");
    expect(banner.textContent).toContain("Code: not recorded");
    const chips = screen.getAllByRole("listitem");
    expect(chips[0].getAttribute("data-stale")).toBe("false");
    expect(chips[1].getAttribute("data-stale")).toBe("true");
    expect(chips[1].className).toContain("text-warning");
  });

  it("renders an honest unavailable state and no <time> element when as_of is null", () => {
    const data = make({
      status: "stale", as_of: null, checked_at: "2026-11-21T03:00:00Z",
      sources: [src({ age_minutes: 1.0 }), src({ kind: "code", last_success_at: null, age_minutes: null, consecutive_failures: 2, stale: true })],
    });
    const { container } = render(<><FreshnessMeta freshness={data} timeZone="UTC" /><FreshnessBanner freshness={data} timeZone="UTC" /></>);
    expect(container.querySelector("time")).toBeNull();
    expect(container.textContent).not.toContain("03:00");
    expect(container.textContent).toContain("sync time unavailable");
    expect(container.textContent).toContain("not yet synced · 2 failed polls in a row");
  });
});
