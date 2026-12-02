import { describe, expect, it } from "vitest";
import type { Freshness, SourceFreshness } from "@/lib/api";
import { formatAge, formatFreshnessTime, interpretFreshness } from "./freshness";

const src = (over: Partial<SourceFreshness> = {}): SourceFreshness => ({
  kind: "planning", system: "github", last_success_at: "2026-11-21T02:56:00Z",
  age_minutes: 4.0, consecutive_failures: 0, stale: false, stale_after_minutes: 10, ...over,
});

const make = (over: Partial<Freshness> = {}): Freshness => ({
  release: "team-a:2.4.0", status: "fresh", as_of: "2026-11-21T02:51:00Z", checked_at: "2026-11-21T03:00:00Z",
  sources: [
    src({ kind: "planning", system: "jira", last_success_at: "2026-11-21T02:51:00Z", age_minutes: 9.0, stale_after_minutes: 70 }),
    src({ kind: "code", system: "github", last_success_at: "2026-11-21T02:57:00Z", age_minutes: 3.0, stale_after_minutes: 10 }),
  ],
  ...over,
});

describe("interpretFreshness", () => {
  it("reports quiet fresh state only when planning and code sources are both present and fresh", () => {
    const view = interpretFreshness(make(), "UTC");
    expect(view.kind).toBe("fresh");
    expect(view.tone).toBe("healthy");
    expect(view.showBanner).toBe(false);
    expect(view.badge).toBe("Updated 9 min ago");
    expect(view.asOf).toBe("2026-11-21T02:51:00Z");
  });

  it("warns on a stale source and formats as_of in the viewer time zone", () => {
    const view = interpretFreshness(
      make({
        status: "stale", as_of: "2026-11-21T02:30:00Z",
        sources: [
          src({ kind: "planning", age_minutes: 2.0 }),
          src({ kind: "code", last_success_at: "2026-11-21T02:30:00Z", age_minutes: 30.0, consecutive_failures: 3, stale: true }),
        ],
      }),
      "America/Los_Angeles",
    );
    expect(view.kind).toBe("stale");
    expect(view.showBanner).toBe(true);
    expect(view.headline).toContain("20 Nov");
    expect(view.headline).toContain("18:30");
    expect(view.detail).toContain("Code (GitHub) has not synced since then");
    expect(view.sources[1].statusText).toBe("30 min ago · 3 failed polls in a row");
  });

  it("does not trust status=fresh when the code stream is missing, empty, or stale", () => {
    const missingCode = interpretFreshness(
      make({ status: "fresh", as_of: "2026-11-21T02:56:00Z", sources: [src({ kind: "planning", system: "jira" })] }),
      "UTC",
    );
    expect(missingCode.kind).toBe("partial");
    expect(missingCode.tone).toBe("warning");
    expect(missingCode.showBanner).toBe(true);
    expect(missingCode.missingKinds).toEqual(["code"]);
    expect(missingCode.headline).toBe("No code sync recorded yet");

    expect(interpretFreshness(make({ status: "fresh", sources: [] }), "UTC").kind).toBe("unknown");
    expect(
      interpretFreshness(make({ status: "fresh", sources: [src(), src({ kind: "code", stale: true, age_minutes: 25.0 })] }), "UTC").kind,
    ).toBe("stale");
  });

  it("never fabricates a timestamp when as_of is null across stale, unknown, final, and unavailable states", () => {
    const checked = "2026-11-21T03:00:00Z";
    const checkedText = formatFreshnessTime(checked, "UTC");
    const cases = [
      interpretFreshness(make({
        status: "stale", as_of: null, checked_at: checked,
        sources: [src({ age_minutes: 1.0 }), src({ kind: "code", last_success_at: null, age_minutes: null, consecutive_failures: 2, stale: true })],
      }), "UTC"),
      interpretFreshness(make({ status: "unknown", as_of: null, checked_at: checked, sources: [] }), "UTC"),
      interpretFreshness(make({ status: "final", as_of: null, checked_at: checked, sources: [src({ kind: "code", last_success_at: null, age_minutes: null })] }), "UTC"),
      interpretFreshness(null, "UTC"),
    ];
    for (const view of cases) {
      expect(view.asOf).toBeNull();
      expect(view.detail).not.toContain(checkedText);
      expect(view.badge).not.toContain(checkedText);
    }
    expect(cases[0].sources[1].statusText).toBe("not yet synced · 2 failed polls in a row");
    expect(cases[1].badge).toBe("Freshness not known");
    expect(cases[2].badge).toBe("Final data (release shipped)");
    expect(cases[3].kind).toBe("unavailable");
  });

  it("distinguishes an unsynced source from an overdue stale source when as_of is null", () => {
    const view = interpretFreshness(
      make({
        status: "stale",
        as_of: null,
        checked_at: "2026-11-21T03:00:00Z",
        sources: [
          src({ kind: "planning", system: "jira", last_success_at: "2026-11-21T01:00:00Z", age_minutes: 120.0, stale: true, stale_after_minutes: 70 }),
          src({ kind: "code", system: "github", last_success_at: null, age_minutes: null, consecutive_failures: 2, stale: true, stale_after_minutes: 10 }),
        ],
      }),
      "UTC",
    );
    expect(view.kind).toBe("stale");
    expect(view.asOf).toBeNull();
    expect(view.detail).toContain("Code (GitHub) has not completed a sync yet, and planning (Jira) is past its freshness threshold.");
    expect(view.detail).not.toContain("planning (Jira) have not completed");
    expect(view.detail).not.toContain("03:00");
  });
});

describe("formatAge", () => {
  it("rounds once before branching so boundaries never produce 60 min or 24 h", () => {
    expect(formatAge(null)).toBeNull();
    expect(formatAge(0.4)).toBe("under 1 min ago");
    expect(formatAge(59.4)).toBe("59 min ago");
    expect(formatAge(59.6)).toBe("1 h ago");
    expect(formatAge(119.6)).toBe("2 h ago");
    expect(formatAge(125.4)).toBe("2 h 5 min ago");
    expect(formatAge(1439.6)).toBe("1 day ago");
  });
});
