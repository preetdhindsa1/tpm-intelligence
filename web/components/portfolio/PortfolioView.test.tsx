import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Portfolio } from "@/lib/portfolio";
import { PortfolioView } from "./PortfolioView";

const fixture: Portfolio = {
  as_of: "2026-11-25T21:00:00Z",
  totals: {
    programs: 1,
    planning_tools: ["github"],
    waiting_on_you: 2,
  },
  programs: [
    {
      key: "kubernetes:v1.38",
      project: "kubernetes",
      display_name: "Kubernetes",
      release: "v1.38",
      as_of: "2026-11-25T21:00:00Z",
      planning_tool: "github",
      code_tools: ["github"],
      has_lab: false,
      has_retro: false,
      stage: {
        current: "verify",
        stages: [
          { name: "plan", status: "done" },
          { name: "build", status: "done" },
          { name: "verify", status: "now" },
          { name: "launch", status: "next" },
          { name: "learn", status: "next" },
        ],
        days_to_next_milestone: 21,
        next_milestone: { name: "Release day", at: "2026-12-16T00:00:00Z" },
      },
      scope: { features_in_release: 63, features_ever: 75 },
      bottleneck: { kind: "critical_flags", severity: "critical", headline: "Critical flags", detail: "11 features have a critical flag" },
      next_decision: { kind: "review_links", label: "Review 2 links", count: 2 },
    },
  ],
  waiting_on_you: [],
  across_programs: [],
  coming_next: [],
  skipped: [],
};

afterEach(cleanup);

describe("PortfolioView accessibility and responsive layout", () => {
  it("renders a keyboard-focusable table with scoped headers and a mobile card list", () => {
    const { container } = render(<PortfolioView data={fixture} />);
    const region = screen.getByRole("region", { name: "Live programs" });
    expect(region.getAttribute("tabindex")).toBe("0");

    const headers = Array.from(container.querySelectorAll("th"));
    expect(headers).toHaveLength(5);
    expect(headers.every((th) => th.getAttribute("scope") === "col")).toBe(true);

    const mobileList = screen.getByRole("list", { name: "Live programs" });
    expect(mobileList.className).toContain("md:hidden");
    expect(screen.getAllByRole("link", { name: "Kubernetes v1.38" })).toHaveLength(2);
  });
});
