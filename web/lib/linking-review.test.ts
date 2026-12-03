import { describe, expect, it } from "vitest";
import { LINKING_CASES_CSV } from "@/lib/linking-cases-fixture";
import {
  applyLabel,
  applyMethod,
  applyNotes,
  computeProgress,
  featureUrl,
  filterIndices,
  isTypingTarget,
  linkingKeyAction,
  moveIndex,
  nextUnlabelledIndex,
  parseLinkingCsv,
  progressText,
  serializeLinkingCsv,
} from "@/lib/linking-review";

describe("linking CSV parsing and serialization", () => {
  it("parses all 70 cases from the linking fixture with every label left blank", () => {
    const cases = parseLinkingCsv(LINKING_CASES_CSV);
    expect(cases).toHaveLength(70);
    expect(cases[0]).toEqual({
      case_id: "L001",
      status: "suggested",
      method: "explicit_key",
      pr: "kubernetes/kubernetes#143893",
      pr_title: "Implement ModelStorage watch",
      pr_url: "https://github.com/kubernetes/kubernetes/pull/143893",
      feature: "kubernetes/enhancements#6268",
      feature_title: "Stall and resume slow watch streams instead of terminating them (WatchCacheStallResume)",
      label: "",
      notes: "",
    });
    // L014 has a comma inside a quoted feature_title.
    expect(cases[13].case_id).toBe("L014");
    expect(cases[13].feature_title).toBe("cAdvisor-less, CRI-full Container and Pod Stats");
    // L061..L070 are unlinked with empty feature fields.
    expect(cases[60]).toMatchObject({
      case_id: "L061",
      status: "unlinked",
      method: "none",
      feature: "",
      feature_title: "",
      label: "",
      notes: "",
    });
    // Never pre-fills any label or note.
    expect(cases.every((c) => c.label === "" && c.notes === "")).toBe(true);
  });

  it("round-trips the 70-case fixture byte-for-byte with CRLF line endings", () => {
    const cases = parseLinkingCsv(LINKING_CASES_CSV);
    expect(serializeLinkingCsv(cases)).toBe(LINKING_CASES_CSV);
  });

  it("quotes commas and escapes double quotes in notes and titles", () => {
    const cases = parseLinkingCsv(LINKING_CASES_CSV).slice(0, 2);
    const updated = applyNotes(
      applyLabel(cases, 0, "no"),
      0,
      'Passing mention, see "KEP #1432"',
    );
    const csv = serializeLinkingCsv(updated);
    const reparsed = parseLinkingCsv(csv);
    expect(reparsed[0].label).toBe("no");
    expect(reparsed[0].notes).toBe('Passing mention, see "KEP #1432"');
    // Untouched row stays completely blank.
    expect(reparsed[1].label).toBe("");
    expect(reparsed[1].notes).toBe("");
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("accepts LF line endings and UTF-8 BOM when loading a CSV", () => {
    const lf = `\ufeff${LINKING_CASES_CSV.replaceAll("\r\n", "\n")}`;
    const cases = parseLinkingCsv(lf);
    expect(cases).toHaveLength(70);
    expect(cases[0].case_id).toBe("L001");
  });

  it("rejects wrong headers, invalid labels, and unclosed quotes", () => {
    expect(() => parseLinkingCsv("")).toThrow(/empty/i);
    expect(() => parseLinkingCsv("id,label\n1,yes\n")).toThrow(/header/i);
    expect(() =>
      parseLinkingCsv(
        "case_id,status,method,pr,pr_title,pr_url,feature,feature_title,label,notes\n" +
          "L001,suggested,explicit_key,k/k#1,title,https://example.com,k/e#1,feat,maybe,\n",
      ),
    ).toThrow(/Invalid label/i);
    expect(() =>
      parseLinkingCsv(
        'case_id,status,method,pr,pr_title,pr_url,feature,feature_title,label,notes\nL001,suggested,explicit_key,k/k#1,"unclosed',
      ),
    ).toThrow(/unclosed/i);
  });
});

describe("linking progress and navigation", () => {
  it("computes progress accurately and keeps unsure out of scored count", () => {
    let cases = parseLinkingCsv(LINKING_CASES_CSV);
    const initial = computeProgress(cases);
    expect(progressText(initial)).toBe("0 of 70 labelled");
    expect(initial).toEqual({
      total: 70,
      labelled: 0,
      yes: 0,
      no: 0,
      unsure: 0,
      blank: 70,
      scored: 0,
      percent: 0,
    });

    cases = applyLabel(cases, 0, "yes");
    cases = applyLabel(cases, 1, "no");
    cases = applyLabel(cases, 2, "unsure");
    const updated = computeProgress(cases);
    expect(progressText(updated)).toBe("3 of 70 labelled");
    expect(updated.yes).toBe(1);
    expect(updated.no).toBe(1);
    expect(updated.unsure).toBe(1);
    expect(updated.scored).toBe(2);
    expect(updated.blank).toBe(67);
    expect(updated.percent).toBe(4);
  });

  it("filters indices and wraps when finding the next unlabelled case", () => {
    let cases = parseLinkingCsv(LINKING_CASES_CSV).slice(0, 4);
    cases = applyLabel(cases, 0, "yes");
    cases = applyLabel(cases, 2, "no");

    expect(filterIndices(cases, "all")).toEqual([0, 1, 2, 3]);
    expect(filterIndices(cases, "unlabelled")).toEqual([1, 3]);
    expect(filterIndices(cases, "labelled")).toEqual([0, 2]);

    expect(nextUnlabelledIndex(cases, 0)).toBe(1);
    expect(nextUnlabelledIndex(cases, 1)).toBe(3);
    expect(nextUnlabelledIndex(cases, 3)).toBe(1);

    cases = applyLabel(cases, 1, "yes");
    cases = applyLabel(cases, 3, "unsure");
    expect(nextUnlabelledIndex(cases, 0)).toBeNull();
  });

  it("clamps moveIndex and keeps method changes independent of label", () => {
    expect(moveIndex(0, -1, 70)).toBe(0);
    expect(moveIndex(69, 1, 70)).toBe(69);
    expect(moveIndex(5, 1, 70)).toBe(6);
    expect(moveIndex(0, 1, 0)).toBe(0);

    const cases = parseLinkingCsv(LINKING_CASES_CSV).slice(0, 2);
    const updated = applyMethod(cases, 0, "tracking_issue_link");
    expect(updated[0].method).toBe("tracking_issue_link");
    expect(updated[0].label).toBe("");
    expect(updated[1].method).toBe(cases[1].method);
  });

  it("derives GitHub issue URLs from feature keys", () => {
    expect(featureUrl("kubernetes/enhancements#6268")).toBe(
      "https://github.com/kubernetes/enhancements/issues/6268",
    );
    expect(featureUrl("")).toBeNull();
    expect(featureUrl("KAFKA-21181")).toBeNull();
  });
});

describe("linking keyboard handling", () => {
  it("maps navigation, label, link method, and notes shortcuts", () => {
    expect(linkingKeyAction({ key: "j" })).toEqual({ type: "next" });
    expect(linkingKeyAction({ key: "ArrowRight" })).toEqual({ type: "next" });
    expect(linkingKeyAction({ key: "k" })).toEqual({ type: "prev" });
    expect(linkingKeyAction({ key: "ArrowLeft" })).toEqual({ type: "prev" });
    expect(linkingKeyAction({ key: "]" })).toEqual({ type: "next_unlabelled" });
    expect(linkingKeyAction({ key: "/" })).toEqual({ type: "focus_notes" });

    expect(linkingKeyAction({ key: "y" })).toEqual({ type: "label", value: "yes" });
    expect(linkingKeyAction({ key: "Y" })).toEqual({ type: "label", value: "yes" });
    expect(linkingKeyAction({ key: "n" })).toEqual({ type: "label", value: "no" });
    expect(linkingKeyAction({ key: "u" })).toEqual({ type: "label", value: "unsure" });
    expect(linkingKeyAction({ key: "c" })).toEqual({ type: "label", value: "" });

    expect(linkingKeyAction({ key: "1" })).toEqual({ type: "method", value: "explicit_key" });
    expect(linkingKeyAction({ key: "2" })).toEqual({ type: "method", value: "tracking_issue_link" });
    expect(linkingKeyAction({ key: "3" })).toEqual({ type: "method", value: "feature_gate" });
    expect(linkingKeyAction({ key: "4" })).toEqual({ type: "method", value: "remote_link" });
    expect(linkingKeyAction({ key: "5" })).toEqual({ type: "method", value: "labels" });
    expect(linkingKeyAction({ key: "6" })).toEqual({ type: "method", value: "ai_suggested" });
    expect(linkingKeyAction({ key: "0" })).toEqual({ type: "method", value: "none" });
    expect(linkingKeyAction({ key: "x" })).toBeNull();
  });

  it("ignores modifier chords and detects typing targets", () => {
    expect(linkingKeyAction({ key: "k", metaKey: true })).toBeNull();
    expect(linkingKeyAction({ key: "c", ctrlKey: true })).toBeNull();
    expect(linkingKeyAction({ key: "y", altKey: true })).toBeNull();

    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isTypingTarget({ tagName: "BUTTON", isContentEditable: false })).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
