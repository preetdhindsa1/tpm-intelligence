"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { LINKING_CASES_SOURCE_PATH } from "@/lib/linking-cases-fixture";
import {
  LINK_METHODS,
  METHOD_LABEL,
  applyLabel,
  applyMethod,
  applyNotes,
  computeProgress,
  featureUrl,
  filterIndices,
  isTypingTarget,
  linkingKeyAction,
  nextUnlabelledIndex,
  parseLinkingCsv,
  progressText,
  serializeLinkingCsv,
  type LinkingCase,
  type LinkingFilter,
  type LinkingLabel,
} from "@/lib/linking-review";
import type { LinkingSource } from "@/lib/linking-source";

const DRAFT_STORAGE_KEY = "pi.linkingReviewDraft.v1";
const DRAFT_EVENT = "pi-linking-review-draft";
let memoryDraft: string | null = null;
const noServerDraft = (): string | null => null;

type StoredDraft = {
  caseIds: string[];
  csv: string;
};

function readRawDraft(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(DRAFT_STORAGE_KEY);
  } catch {
    return memoryDraft;
  }
}

function subscribeDraft(onChange: () => void): () => void {
  window.addEventListener(DRAFT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(DRAFT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function parseDraft(raw: string | null, expectedIds: readonly string[]): LinkingCase[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    if (!parsed.csv || !Array.isArray(parsed.caseIds)) return null;
    if (
      parsed.caseIds.length !== expectedIds.length ||
      parsed.caseIds.some((id, idx) => id !== expectedIds[idx])
    ) {
      return null;
    }
    return parseLinkingCsv(parsed.csv);
  } catch {
    return null;
  }
}

function writeDraft(cases: readonly LinkingCase[]): void {
  const payload = JSON.stringify({
    caseIds: cases.map((c) => c.case_id),
    csv: serializeLinkingCsv(cases),
  } satisfies StoredDraft);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, payload);
    memoryDraft = null;
  } catch {
    memoryDraft = payload;
  }
  window.dispatchEvent(new Event(DRAFT_EVENT));
}

function clearDraft(): void {
  memoryDraft = null;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  window.dispatchEvent(new Event(DRAFT_EVENT));
}

function statusBadgeTone(status: string): string {
  if (status === "verified") return "bg-healthy-bg text-healthy";
  if (status === "suggested") return "bg-warning-bg text-warning";
  return "bg-slate-100 text-slate-700";
}

function labelBadge(label: LinkingLabel): { text: string; tone: string } {
  if (label === "yes") return { text: "Label: yes", tone: "bg-healthy-bg text-healthy" };
  if (label === "no") return { text: "Label: no", tone: "bg-critical-bg text-critical" };
  if (label === "unsure") return { text: "Label: unsure", tone: "bg-warning-bg text-warning" };
  return { text: "Unlabelled (blank)", tone: "bg-slate-100 text-slate-700" };
}

export function LinkingLabeler({
  initialCsv,
  source,
}: {
  initialCsv: string;
  source: LinkingSource;
}) {
  const initialCases = useMemo(() => parseLinkingCsv(initialCsv), [initialCsv]);
  const initialIds = useMemo(() => initialCases.map((c) => c.case_id), [initialCases]);
  const originalMethodById = useMemo(
    () => new Map(initialCases.map((c) => [c.case_id, c.method])),
    [initialCases],
  );

  const rawDraft = useSyncExternalStore(subscribeDraft, readRawDraft, noServerDraft);
  const draftCases = useMemo(() => parseDraft(rawDraft, initialIds), [rawDraft, initialIds]);
  const [uploadedCases, setUploadedCases] = useState<LinkingCase[] | null>(null);
  const cases = uploadedCases ?? draftCases ?? initialCases;
  const hasDraft = uploadedCases !== null || draftCases !== null;

  const [activeIndex, setActiveIndex] = useState(0);
  const [filter, setFilter] = useState<LinkingFilter>("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const notesRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const progress = useMemo(() => computeProgress(cases), [cases]);
  const filteredIndices = useMemo(() => filterIndices(cases, filter), [cases, filter]);
  const current = cases[activeIndex] ?? null;

  const commit = useCallback(
    (updater: (prev: LinkingCase[]) => LinkingCase[]) => {
      setError(null);
      const next = updater(cases);
      if (uploadedCases !== null) {
        setUploadedCases(next);
      }
      writeDraft(next);
    },
    [cases, uploadedCases],
  );

  const stepCase = useCallback(
    (dir: 1 | -1) => {
      if (cases.length === 0) return;
      if (filter === "all") {
        setActiveIndex((i) => Math.min(cases.length - 1, Math.max(0, i + dir)));
        return;
      }
      if (filteredIndices.length === 0) return;
      if (dir === 1) {
        const next = filteredIndices.find((idx) => idx > activeIndex);
        if (next !== undefined) setActiveIndex(next);
      } else {
        const prev = [...filteredIndices].reverse().find((idx) => idx < activeIndex);
        if (prev !== undefined) setActiveIndex(prev);
      }
    },
    [activeIndex, cases.length, filter, filteredIndices],
  );

  const jumpNextUnlabelled = useCallback(() => {
    const next = nextUnlabelledIndex(cases, activeIndex);
    if (next === null) {
      setNotice("All cases have a label.");
      return;
    }
    setActiveIndex(next);
  }, [activeIndex, cases]);

  const setLabel = useCallback(
    (value: LinkingLabel) => {
      if (!current) return;
      commit((prev) => applyLabel(prev, activeIndex, value));
    },
    [activeIndex, commit, current],
  );

  const setMethod = useCallback(
    (value: string) => {
      if (!current) return;
      commit((prev) => applyMethod(prev, activeIndex, value));
    },
    [activeIndex, commit, current],
  );

  const setNotes = useCallback(
    (value: string) => {
      if (!current) return;
      commit((prev) => applyNotes(prev, activeIndex, value));
    },
    [activeIndex, commit, current],
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (isTypingTarget(e.target as HTMLElement | null)) return;
      const action = linkingKeyAction(e);
      if (!action) return;
      e.preventDefault();
      if (action.type === "next") {
        stepCase(1);
      } else if (action.type === "prev") {
        stepCase(-1);
      } else if (action.type === "next_unlabelled") {
        jumpNextUnlabelled();
      } else if (action.type === "focus_notes") {
        notesRef.current?.focus();
      } else if (action.type === "label") {
        setLabel(action.value);
      } else if (action.type === "method") {
        setMethod(action.value);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [jumpNextUnlabelled, setLabel, setMethod, stepCase]);

  function handleFilterChange(nextFilter: LinkingFilter) {
    setFilter(nextFilter);
    const matching = filterIndices(cases, nextFilter);
    if (matching.length > 0 && !matching.includes(activeIndex)) {
      setActiveIndex(matching[0]);
    }
  }

  function handleDownload() {
    const csv = serializeLinkingCsv(cases);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "linking.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice(
      `Downloaded linking.csv (${progressText(progress)}). Replace ${LINKING_CASES_SOURCE_PATH} in your checkout and run make evals.`,
    );
  }

  async function handleUpload(file: File | null) {
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const loaded = parseLinkingCsv(text);
      setUploadedCases(loaded);
      setActiveIndex(0);
      setFilter("all");
      writeDraft(loaded);
      setNotice(`Loaded ${loaded.length} cases from ${file.name} (${progressText(computeProgress(loaded))}).`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not parse the CSV file.");
    }
  }

  function handleReset() {
    clearDraft();
    setUploadedCases(null);
    setActiveIndex(0);
    setFilter("all");
    setError(null);
    setNotice("Reset to the loaded CSV. Blank cases are blank again.");
  }

  const isUnlinked = current ? current.status === "unlinked" || current.feature.trim() === "" : false;
  const issueHref = current ? featureUrl(current.feature) : null;
  const originalMethod = current ? originalMethodById.get(current.case_id) ?? current.method : "";
  const methodChanged = current ? current.method !== originalMethod : false;
  const badge = current ? labelBadge(current.label) : null;
  const canPrev = filter === "all" ? activeIndex > 0 : filteredIndices.some((idx) => idx < activeIndex);
  const canNext =
    filter === "all" ? activeIndex < cases.length - 1 : filteredIndices.some((idx) => idx > activeIndex);

  return (
    <div className="mx-auto max-w-[1100px] space-y-5">
      <section className="rounded-2xl bg-ink px-6 py-6 text-white">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-300">
          Review tools · Wave 2
        </p>
        <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight">
          Linking cases eval labeler
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-200">
          Label the 70 sampled PR-to-feature cases from <code className="text-indigo-200">{LINKING_CASES_SOURCE_PATH}</code>{" "}
          so <code className="text-indigo-200">evals/linking.py</code> can measure deterministic linker precision. Every
          label comes from a person; blank cases stay blank and nothing is suggested or pre-filled.
        </p>
        <p className="mt-2 text-xs text-slate-300">
          {source === "repo"
            ? `Source: ${LINKING_CASES_SOURCE_PATH} in this checkout.`
            : `Source: bundled copy of ${LINKING_CASES_SOURCE_PATH} (read endpoint not added yet).`}
        </p>
      </section>

      <section
        aria-label="Saving notice"
        className="rounded-xl border border-amber-200 bg-warning-bg px-4 py-3 text-sm text-warning"
      >
        <p className="font-medium">
          This page cannot write directly to the repository.
        </p>
        <p className="mt-0.5 text-slate-800">
          Your labels stay in this browser until you click <strong>Download linking.csv</strong>, replace{" "}
          <code className="rounded bg-white/70 px-1 py-0.5 text-xs">{LINKING_CASES_SOURCE_PATH}</code> in your
          checkout, and run <code className="rounded bg-white/70 px-1 py-0.5 text-xs">make evals</code>.
        </p>
      </section>

      <section aria-label="Progress and CSV actions" className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-heading text-xl font-semibold text-slate-900" data-testid="progress-text">
              {progressText(progress)}
            </p>
            <p className="mt-0.5 text-sm text-slate-600">
              {progress.yes} yes · {progress.no} no · {progress.unsure} unsure · {progress.blank} blank{" "}
              <span className="text-slate-500">
                (yes and no count toward precision; unsure is excluded)
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-11 rounded-lg bg-action px-4 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Download linking.csv
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              aria-label="Load linking CSV file"
              className="sr-only"
              onChange={(e) => {
                void handleUpload(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Load CSV
            </button>
            {hasDraft && (
              <button
                type="button"
                onClick={handleReset}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset draft
              </button>
            )}
          </div>
        </div>
        <div
          role="progressbar"
          aria-label="Labeling progress"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.labelled}
          className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
        >
          <div
            className="h-full rounded-full bg-action transition-all"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </section>

      {notice && (
        <p role="status" className="rounded-xl bg-healthy-bg px-4 py-3 text-sm font-medium text-healthy">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-critical-bg px-4 py-3 text-sm font-medium text-critical">
          {error}
        </p>
      )}

      <section
        aria-label="Case navigation"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3"
      >
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter cases">
          {(
            [
              { id: "all", label: `All (${progress.total})` },
              { id: "unlabelled", label: `Unlabelled (${progress.blank})` },
              { id: "labelled", label: `Labelled (${progress.labelled})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => handleFilterChange(f.id)}
              className={`min-h-11 rounded-lg px-3 text-sm font-medium ${
                filter === f.id
                  ? "bg-action text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="case-jump" className="sr-only">
            Jump to case
          </label>
          <select
            id="case-jump"
            aria-label="Jump to case"
            value={activeIndex}
            onChange={(e) => setActiveIndex(Number(e.target.value))}
            className="min-h-11 max-w-[240px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
          >
            {cases.map((c, idx) => (
              <option key={c.case_id} value={idx}>
                {c.case_id} · {c.label || "blank"} · {c.pr.split("#").pop() ? `#${c.pr.split("#").pop()}` : c.pr}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => stepCase(-1)}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            Previous <kbd className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">k</kbd>
          </button>
          <span className="px-1 text-sm font-medium text-slate-700" data-testid="case-position">
            Case {cases.length === 0 ? 0 : activeIndex + 1} of {cases.length}
          </span>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => stepCase(1)}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            Next <kbd className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">j</kbd>
          </button>
          <button
            type="button"
            disabled={progress.blank === 0}
            onClick={jumpNextUnlabelled}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            Next unlabelled <kbd className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">]</kbd>
          </button>
        </div>
      </section>

      {filter !== "all" && filteredIndices.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            {filter === "unlabelled"
              ? "Every case has a label. Switch to All or download linking.csv."
              : "No cases are labelled yet. Switch to All or Unlabelled to begin."}
          </p>
        </section>
      ) : current ? (
        <article
          aria-label={`Case ${current.case_id}`}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-heading text-lg font-bold text-slate-900" data-testid="case-id">
                {current.case_id}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeTone(current.status)}`}>
                CSV status: {current.status}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                CSV method: {METHOD_LABEL.get(current.method) ?? current.method} ({current.method})
              </span>
            </div>
            {badge && (
              <span
                data-testid="current-label-badge"
                className={`rounded-full px-3 py-1 text-xs font-semibold ${badge.tone}`}
              >
                {badge.text}
              </span>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Candidate pull request
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-slate-900">{current.pr}</p>
              <h2 className="mt-1 font-heading text-base font-semibold text-slate-900">
                {current.pr_title || "No pull request title"}
              </h2>
              {current.pr_url && (
                <a
                  href={current.pr_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-action hover:underline"
                >
                  Open pull request on GitHub
                </a>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Candidate work item
              </p>
              {isUnlinked ? (
                <>
                  <p className="mt-1 font-heading text-base font-semibold text-slate-900">
                    No linked work item (unlinked PR)
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    The deterministic linker did not link this pull request to a feature. Mark <strong>Yes</strong> if
                    it is correctly unlinked, or <strong>No</strong> and put the feature number in notes if it belongs
                    to a feature.
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-900">{current.feature}</p>
                  <h2 className="mt-1 font-heading text-base font-semibold text-slate-900">
                    {current.feature_title || "No work item title"}
                  </h2>
                  {issueHref && (
                    <a
                      href={issueHref}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-action hover:underline"
                    >
                      Open work item on GitHub
                    </a>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">
                {isUnlinked
                  ? "1. Label: was this PR correctly left unlinked?"
                  : "1. Label: is this PR work for this work item?"}
              </p>
              <span className="text-xs text-slate-500">
                Writes to the <code>label</code> column (never pre-filled)
              </span>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Case label">
              <button
                type="button"
                aria-pressed={current.label === "yes"}
                onClick={() => setLabel("yes")}
                className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${
                  current.label === "yes"
                    ? "border-healthy bg-healthy-bg text-healthy"
                    : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                Yes {isUnlinked ? "(correctly unlinked)" : "(correct link)"}{" "}
                <kbd className="ml-1.5 rounded bg-white/80 px-1.5 py-0.5 text-xs text-slate-700">y</kbd>
              </button>
              <button
                type="button"
                aria-pressed={current.label === "no"}
                onClick={() => setLabel("no")}
                className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${
                  current.label === "no"
                    ? "border-critical bg-critical-bg text-critical"
                    : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                No {isUnlinked ? "(belongs to a feature)" : "(not this feature)"}{" "}
                <kbd className="ml-1.5 rounded bg-white/80 px-1.5 py-0.5 text-xs text-slate-700">n</kbd>
              </button>
              <button
                type="button"
                aria-pressed={current.label === "unsure"}
                onClick={() => setLabel("unsure")}
                className={`min-h-11 rounded-lg border px-4 text-sm font-semibold ${
                  current.label === "unsure"
                    ? "border-warning bg-warning-bg text-warning"
                    : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                Unsure (exclude){" "}
                <kbd className="ml-1.5 rounded bg-white/80 px-1.5 py-0.5 text-xs text-slate-700">u</kbd>
              </button>
              <button
                type="button"
                disabled={current.label === ""}
                onClick={() => setLabel("")}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Clear <kbd className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">c</kbd>
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">
                2. Link method{" "}
                {methodChanged && (
                  <span className="ml-2 text-xs font-medium text-warning">
                    Changed from {originalMethod}
                  </span>
                )}
              </p>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>
                  Writes to the <code>method</code> column (does not auto-fill label)
                </span>
                {methodChanged && (
                  <button
                    type="button"
                    onClick={() => setMethod(originalMethod)}
                    className="font-medium text-action hover:underline"
                  >
                    Reset to {originalMethod}
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Link method">
              {LINK_METHODS.map((m) => {
                const selected = current.method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setMethod(m.id)}
                    className={`min-h-11 rounded-lg border px-3 text-sm font-medium ${
                      selected
                        ? "border-action bg-indigo-50 text-action"
                        : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    {m.label}{" "}
                    <kbd className="ml-1 rounded bg-white/80 px-1.5 py-0.5 text-xs text-slate-600">
                      {m.shortcut}
                    </kbd>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-slate-100 pt-4">
            <label htmlFor="case-notes" className="block text-sm font-semibold text-slate-900">
              3. Notes{" "}
              <kbd className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-600">/</kbd>
              <span className="ml-2 text-xs font-normal text-slate-500">
                Press Esc to return to keyboard shortcuts
              </span>
            </label>
            <input
              id="case-notes"
              ref={notesRef}
              type="text"
              value={current.notes}
              onChange={(e) => setNotes(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.currentTarget.blur();
                }
              }}
              placeholder={
                isUnlinked
                  ? "Optional — if No, note the feature number (for example #6395)"
                  : "Optional — short reason or evidence"
              }
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            />
          </div>
        </article>
      ) : null}

      <section aria-label="Keyboard shortcuts" className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <p className="font-semibold text-slate-800">Keyboard shortcuts</p>
        <p className="mt-1">
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">j</kbd> /{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">→</kbd> next ·{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">k</kbd> /{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">←</kbd> previous ·{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">]</kbd> next unlabelled ·{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">y</kbd> yes ·{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">n</kbd> no ·{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">u</kbd> unsure ·{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">c</kbd> clear ·{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">1</kbd>–
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">6</kbd>,{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">0</kbd> link method ·{" "}
          <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">/</kbd> notes
        </p>
      </section>
    </div>
  );
}
