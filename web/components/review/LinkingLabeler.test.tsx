import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LINKING_CASES_CSV } from "@/lib/linking-cases-fixture";
import { parseLinkingCsv } from "@/lib/linking-review";
import { LinkingLabeler } from "./LinkingLabeler";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

beforeEach(() => {
  window.localStorage.clear();
});

describe("LinkingLabeler", () => {
  it("shows one case at a time with 0 of 70 labelled, blank labels, and repo-write notice", () => {
    render(<LinkingLabeler initialCsv={LINKING_CASES_CSV} source="fixture" />);

    expect(screen.getByTestId("progress-text").textContent).toBe("0 of 70 labelled");
    expect(screen.getByTestId("case-id").textContent).toBe("L001");
    expect(screen.getByTestId("case-position").textContent).toBe("Case 1 of 70");
    expect(screen.getByText("Implement ModelStorage watch")).toBeTruthy();
    expect(screen.getByText("kubernetes/enhancements#6268")).toBeTruthy();
    // Case 2 is not shown at the same time.
    expect(screen.queryByText(/Node Declared Features: allow a feature/)).toBeNull();

    // Never pre-fills or auto-labels.
    expect(screen.getByTestId("current-label-badge").textContent).toBe("Unlabelled (blank)");
    expect(screen.getByRole("button", { name: /^Yes \(/ }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: /^No \(/ }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: /^Unsure \(/ }).getAttribute("aria-pressed")).toBe("false");

    // Clearly states that it cannot write directly to the repo and offers a CSV download.
    expect(screen.getByText(/cannot write directly to the repository/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download linking.csv" })).toBeTruthy();
  });

  it("supports keyboard shortcuts for navigation, labels, link methods, and clearing", () => {
    render(<LinkingLabeler initialCsv={LINKING_CASES_CSV} source="repo" />);

    // Pick a link method with key 3 (feature_gate) — must NOT auto-fill the label!
    fireEvent.keyDown(window, { key: "3" });
    expect(screen.getByRole("button", { name: /^Feature gate/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("current-label-badge").textContent).toBe("Unlabelled (blank)");
    expect(screen.getByTestId("progress-text").textContent).toBe("0 of 70 labelled");

    // Label L001 yes with key y.
    fireEvent.keyDown(window, { key: "y" });
    expect(screen.getByTestId("current-label-badge").textContent).toBe("Label: yes");
    expect(screen.getByTestId("progress-text").textContent).toBe("1 of 70 labelled");

    // Move to L002 with j, label no with n.
    fireEvent.keyDown(window, { key: "j" });
    expect(screen.getByTestId("case-id").textContent).toBe("L002");
    fireEvent.keyDown(window, { key: "n" });
    expect(screen.getByTestId("progress-text").textContent).toBe("2 of 70 labelled");

    // Move to L003 with ArrowRight, label unsure with u, then clear with c.
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByTestId("case-id").textContent).toBe("L003");
    fireEvent.keyDown(window, { key: "u" });
    expect(screen.getByTestId("progress-text").textContent).toBe("3 of 70 labelled");
    fireEvent.keyDown(window, { key: "c" });
    expect(screen.getByTestId("current-label-badge").textContent).toBe("Unlabelled (blank)");
    expect(screen.getByTestId("progress-text").textContent).toBe("2 of 70 labelled");

    // Move back to L002 with k and L001 with ArrowLeft.
    fireEvent.keyDown(window, { key: "k" });
    expect(screen.getByTestId("case-id").textContent).toBe("L002");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByTestId("case-id").textContent).toBe("L001");

    // Jump to next unlabelled case (L003) with ].
    fireEvent.keyDown(window, { key: "]" });
    expect(screen.getByTestId("case-id").textContent).toBe("L003");
  });

  it("ignores keyboard shortcuts while typing in the notes field", () => {
    render(<LinkingLabeler initialCsv={LINKING_CASES_CSV} source="repo" />);

    const notes = screen.getByLabelText(/Notes/) as HTMLInputElement;
    fireEvent.keyDown(window, { key: "/" });
    expect(document.activeElement).toBe(notes);

    fireEvent.keyDown(notes, { key: "y" });
    fireEvent.keyDown(notes, { key: "j" });
    fireEvent.keyDown(notes, { key: "2" });
    expect(screen.getByTestId("case-id").textContent).toBe("L001");
    expect(screen.getByTestId("current-label-badge").textContent).toBe("Unlabelled (blank)");
    expect(screen.getByTestId("progress-text").textContent).toBe("0 of 70 labelled");

    fireEvent.keyDown(notes, { key: "Escape" });
    expect(document.activeElement).not.toBe(notes);
  });

  it("shows unlinked guidance on unlinked rows like L061", () => {
    render(<LinkingLabeler initialCsv={LINKING_CASES_CSV} source="fixture" />);

    const jump = screen.getByLabelText("Jump to case");
    fireEvent.change(jump, { target: { value: "60" } });
    expect(screen.getByTestId("case-id").textContent).toBe("L061");
    expect(screen.getByText(/No linked work item \(unlinked PR\)/)).toBeTruthy();
    expect(screen.getByText(/was this PR correctly left unlinked/i)).toBeTruthy();
  });

  it("downloads the updated CSV in the exact format of evals/cases/linking.csv", async () => {
    const blobs: Blob[] = [];
    const createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:mock-linking-csv";
    });
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<LinkingLabeler initialCsv={LINKING_CASES_CSV} source="fixture" />);

    fireEvent.keyDown(window, { key: "y" });
    fireEvent.change(screen.getByLabelText(/Notes/), { target: { value: "confirmed from PR body" } });
    fireEvent.click(screen.getByRole("button", { name: "Download linking.csv" }));

    expect(blobs).toHaveLength(1);
    const exported = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blobs[0]);
    });
    expect(exported.includes("\r\n")).toBe(true);
    const parsed = parseLinkingCsv(exported);
    expect(parsed).toHaveLength(70);
    expect(parsed[0].label).toBe("yes");
    expect(parsed[0].notes).toBe("confirmed from PR body");
    // Every other row remains blank.
    expect(parsed.slice(1).every((r) => r.label === "" && r.notes === "")).toBe(true);
  });

  it("resets a local draft back to blank and shows an error on malformed CSV upload", async () => {
    render(<LinkingLabeler initialCsv={LINKING_CASES_CSV} source="fixture" />);

    fireEvent.keyDown(window, { key: "y" });
    expect(screen.getByTestId("progress-text").textContent).toBe("1 of 70 labelled");

    fireEvent.click(screen.getByRole("button", { name: "Reset draft" }));
    expect(screen.getByTestId("progress-text").textContent).toBe("0 of 70 labelled");
    expect(screen.getByTestId("current-label-badge").textContent).toBe("Unlabelled (blank)");

    const fileInput = screen.getByLabelText("Load linking CSV file") as HTMLInputElement;
    const badFile = new File(["wrong,header\n1,2\n"], "bad.csv", { type: "text/csv" });
    Object.defineProperty(badFile, "text", { value: async () => "wrong,header\n1,2\n" });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect((await screen.findByRole("alert")).textContent).toMatch(/CSV header must be/i);
  });
});
