import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RaidList, RaidSummary } from "@/lib/api-raid";
import { RaidTabs } from "./RaidTabs";

vi.mock("@/components/Me", () => ({
  useMe: () => ({ login: null, signed_in: false, approver: false, mode: "test" }),
  ApproverNote: () => null,
}));

const emptyList: RaidList = {
  project: "kubernetes",
  release: "v1.38",
  as_of: "2026-11-25T21:00:00Z",
  synthetic: false,
  items: [],
};

const summary: RaidSummary = {
  project: "kubernetes",
  release: "v1.38",
  as_of: "2026-11-25T21:00:00Z",
  synthetic: false,
  by_type: [],
  risks_without_owner: 0,
  waiting_for_review: 0,
  sources: 0,
};

afterEach(cleanup);

describe("RaidTabs keyboard navigation", () => {
  it("switches tabs and moves focus with ArrowRight and ArrowLeft", () => {
    render(<RaidTabs queue={emptyList} summary={summary} tracker={emptyList} />);
    const queueTab = screen.getByRole("tab", { name: "Waiting for review" });
    const trackerTab = screen.getByRole("tab", { name: "Tracker" });

    expect(queueTab.getAttribute("aria-selected")).toBe("true");
    expect(queueTab.getAttribute("aria-controls")).toBe("raid-panel-queue");
    expect(screen.getByRole("tabpanel").id).toBe("raid-panel-queue");

    fireEvent.keyDown(queueTab, { key: "ArrowRight" });
    expect(trackerTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(trackerTab);
    expect(screen.getByRole("tabpanel").id).toBe("raid-panel-tracker");

    fireEvent.keyDown(trackerTab, { key: "ArrowLeft" });
    expect(queueTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(queueTab);
  });
});
