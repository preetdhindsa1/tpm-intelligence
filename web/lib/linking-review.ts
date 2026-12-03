// Pure CSV parsing, serialization, progress, and keyboard helpers for Wave 2
// linking-case labeling (evals/cases/linking.csv). Never pre-fills or suggests labels.

export const LINKING_COLUMNS = [
  "case_id",
  "status",
  "method",
  "pr",
  "pr_title",
  "pr_url",
  "feature",
  "feature_title",
  "label",
  "notes",
] as const;

export type LinkingColumn = (typeof LINKING_COLUMNS)[number];

export type LinkingLabel = "" | "yes" | "no" | "unsure";

export type LinkMethodOption = {
  id: string;
  label: string;
  shortcut: string;
};

// Matches linker/methods.py (strongest evidence first) plus "none" for unlinked rows.
export const LINK_METHODS: readonly LinkMethodOption[] = [
  { id: "explicit_key", label: "Explicit key", shortcut: "1" },
  { id: "tracking_issue_link", label: "Tracking issue link", shortcut: "2" },
  { id: "feature_gate", label: "Feature gate", shortcut: "3" },
  { id: "remote_link", label: "Remote link", shortcut: "4" },
  { id: "labels", label: "Labels", shortcut: "5" },
  { id: "ai_suggested", label: "AI suggested", shortcut: "6" },
  { id: "none", label: "None", shortcut: "0" },
];

export const METHOD_BY_KEY: ReadonlyMap<string, string> = new Map(
  LINK_METHODS.map((m) => [m.shortcut, m.id]),
);

export const METHOD_LABEL: ReadonlyMap<string, string> = new Map(
  LINK_METHODS.map((m) => [m.id, m.label]),
);

export type LinkingCase = {
  case_id: string;
  status: string;
  method: string;
  pr: string;
  pr_title: string;
  pr_url: string;
  feature: string;
  feature_title: string;
  label: LinkingLabel;
  notes: string;
};

export type LinkingProgress = {
  total: number;
  labelled: number;
  yes: number;
  no: number;
  unsure: number;
  blank: number;
  scored: number;
  percent: number;
};

export type LinkingFilter = "all" | "unlabelled" | "labelled";

export type LinkingKeyAction =
  | { type: "next" }
  | { type: "prev" }
  | { type: "next_unlabelled" }
  | { type: "focus_notes" }
  | { type: "label"; value: LinkingLabel }
  | { type: "method"; value: string };

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

function parseCsvRecords(input: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error("CSV has an unclosed quoted field.");
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function normalizeLabel(raw: string): LinkingLabel {
  const v = raw.trim().toLowerCase();
  if (v === "") return "";
  if (v === "yes" || v === "no" || v === "unsure") return v;
  throw new Error(`Invalid label value "${raw}". Expected yes, no, unsure, or blank.`);
}

/** Parse evals/cases/linking.csv text into typed cases without filling blank labels. */
export function parseLinkingCsv(csvText: string): LinkingCase[] {
  const records = parseCsvRecords(csvText).filter((r) => !(r.length === 1 && r[0] === ""));
  if (records.length === 0) {
    throw new Error("CSV is empty.");
  }
  const header = records[0];
  if (
    header.length !== LINKING_COLUMNS.length ||
    LINKING_COLUMNS.some((col, i) => header[i] !== col)
  ) {
    throw new Error(`CSV header must be: ${LINKING_COLUMNS.join(",")}`);
  }
  const cases: LinkingCase[] = [];
  for (let r = 1; r < records.length; r += 1) {
    const row = records[r];
    if (row.length !== LINKING_COLUMNS.length) {
      throw new Error(`Row ${r + 1} has ${row.length} columns; expected ${LINKING_COLUMNS.length}.`);
    }
    cases.push({
      case_id: row[0],
      status: row[1],
      method: row[2],
      pr: row[3],
      pr_title: row[4],
      pr_url: row[5],
      feature: row[6],
      feature_title: row[7],
      label: normalizeLabel(row[8]),
      notes: row[9],
    });
  }
  return cases;
}

function csvField(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\r") || value.includes("\n")) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/**
 * Serialize cases in the exact format of evals/cases/linking.csv (Python csv.DictWriter:
 * QUOTE_MINIMAL, CRLF line endings, trailing CRLF).
 */
export function serializeLinkingCsv(cases: readonly LinkingCase[]): string {
  const lines = [
    LINKING_COLUMNS.join(","),
    ...cases.map((c) =>
      LINKING_COLUMNS.map((col) => csvField(c[col])).join(","),
    ),
  ];
  return `${lines.join("\r\n")}\r\n`;
}

export function computeProgress(cases: readonly LinkingCase[]): LinkingProgress {
  let yes = 0;
  let no = 0;
  let unsure = 0;
  for (const c of cases) {
    if (c.label === "yes") yes += 1;
    else if (c.label === "no") no += 1;
    else if (c.label === "unsure") unsure += 1;
  }
  const total = cases.length;
  const labelled = yes + no + unsure;
  const blank = total - labelled;
  const scored = yes + no;
  const percent = total === 0 ? 0 : Math.round((labelled / total) * 100);
  return { total, labelled, yes, no, unsure, blank, scored, percent };
}

/** "0 of 70 labelled". */
export function progressText(progress: LinkingProgress): string {
  return `${progress.labelled} of ${progress.total} labelled`;
}

export function filterIndices(cases: readonly LinkingCase[], filter: LinkingFilter): number[] {
  const out: number[] = [];
  for (let i = 0; i < cases.length; i += 1) {
    const isLabelled = cases[i].label !== "";
    if (filter === "all" || (filter === "labelled" && isLabelled) || (filter === "unlabelled" && !isLabelled)) {
      out.push(i);
    }
  }
  return out;
}

export function moveIndex(index: number, dir: 1 | -1, length: number): number {
  if (length <= 0) return 0;
  return Math.min(length - 1, Math.max(0, index + dir));
}

/** Next blank case after `afterIndex` (wrapping around), or null when all cases are labelled. */
export function nextUnlabelledIndex(cases: readonly LinkingCase[], afterIndex: number): number | null {
  if (cases.length === 0) return null;
  for (let offset = 1; offset <= cases.length; offset += 1) {
    const idx = (afterIndex + offset + cases.length) % cases.length;
    if (cases[idx].label === "") return idx;
  }
  return null;
}

/** Convert "owner/repo#1234" into its GitHub issue URL, or null when blank or non-GitHub. */
export function featureUrl(feature: string): string | null {
  const m = feature.trim().match(/^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)#(\d+)$/);
  if (!m) return null;
  return `https://github.com/${m[1]}/issues/${m[2]}`;
}

export function isTypingTarget(el: { tagName: string; isContentEditable?: boolean } | null): boolean {
  if (!el) return false;
  return Boolean(el.isContentEditable) || TYPING_TAGS.has(el.tagName);
}

/**
 * Keyboard map for single-case labeling:
 * - j / ArrowRight: next case
 * - k / ArrowLeft: previous case
 * - ]: jump to next unlabelled case
 * - y / n / u / c: label yes, no, unsure, or clear to blank
 * - 1..6, 0: pick link method
 * - /: focus notes field
 * Ignores chords with Ctrl, Meta, or Alt so browser and Cmd+K shortcuts stay intact.
 */
export function linkingKeyAction(e: {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
}): LinkingKeyAction | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  if (e.key === "ArrowRight") return { type: "next" };
  if (e.key === "ArrowLeft") return { type: "prev" };
  const key = e.key.toLowerCase();
  if (key === "j") return { type: "next" };
  if (key === "k") return { type: "prev" };
  if (key === "]") return { type: "next_unlabelled" };
  if (key === "/") return { type: "focus_notes" };
  if (key === "y") return { type: "label", value: "yes" };
  if (key === "n") return { type: "label", value: "no" };
  if (key === "u") return { type: "label", value: "unsure" };
  if (key === "c") return { type: "label", value: "" };
  const method = METHOD_BY_KEY.get(key);
  if (method) return { type: "method", value: method };
  return null;
}

export function applyLabel(
  cases: readonly LinkingCase[],
  index: number,
  label: LinkingLabel,
): LinkingCase[] {
  return cases.map((c, i) => (i === index ? { ...c, label } : c));
}

export function applyMethod(
  cases: readonly LinkingCase[],
  index: number,
  method: string,
): LinkingCase[] {
  return cases.map((c, i) => (i === index ? { ...c, method } : c));
}

export function applyNotes(
  cases: readonly LinkingCase[],
  index: number,
  notes: string,
): LinkingCase[] {
  return cases.map((c, i) => (i === index ? { ...c, notes } : c));
}
