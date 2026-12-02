// Pure interpretation of GET /releases/{name}/freshness (ADR-0036).
// Inspects `sources` directly rather than trusting `status === "fresh"` alone, and never
// fabricates a timestamp when `as_of` is null.
import type { Freshness, SourceFreshness } from "@/lib/api";

export type FreshnessTone = "healthy" | "warning" | "neutral";
export type FreshnessKind = "fresh" | "partial" | "stale" | "final" | "unknown" | "unavailable";
export type FreshnessSourceRow = { key: string; label: string; statusText: string; stale: boolean };

export type FreshnessView = {
  kind: FreshnessKind;
  tone: FreshnessTone;
  badge: string;
  headline: string | null;
  detail: string;
  asOf: string | null;
  missingKinds: ("planning" | "code")[];
  sources: FreshnessSourceRow[];
  showBanner: boolean;
};

const SYSTEMS: Record<string, string> = { github: "GitHub", jira: "Jira", gitlab: "GitLab", linear: "Linear" };
const EXPECTED = ["planning", "code"] as const;

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const join = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const validIso = (iso: string | null | undefined) => (iso && !Number.isNaN(new Date(iso).getTime()) ? iso : null);
const kindWord = (k: string) => k.replaceAll("_", " ");

export const systemLabel = (system: string): string => SYSTEMS[system.toLowerCase()] ?? (cap(system) || "Source");

/** Format an ISO UTC timestamp in the viewer's time zone (or `timeZone` when given). */
export function formatFreshnessTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "short",
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(iso));
}

export function formatAge(minutes: number | null): string | null {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 1) return "under 1 min ago";
  const total = Math.round(minutes);
  if (total < 60) return `${total} min ago`;
  if (total < 1440) {
    const h = Math.floor(total / 60);
    const m = total % 60;
    return m > 0 ? `${h} h ${m} min ago` : `${h} h ago`;
  }
  const d = Math.round(total / 1440);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

function sourceRow(s: SourceFreshness, i: number, tz?: string): FreshnessSourceRow {
  const syncedAt = validIso(s.last_success_at);
  const base = syncedAt === null ? "not yet synced" : (formatAge(s.age_minutes) ?? `synced ${formatFreshnessTime(syncedAt, tz)}`);
  const fail = s.consecutive_failures > 0 ? ` · ${s.consecutive_failures} failed poll${s.consecutive_failures === 1 ? "" : "s"} in a row` : "";
  return { key: `${s.kind}:${s.system}:${i}`, label: `${cap(kindWord(s.kind))} (${systemLabel(s.system)})`, statusText: `${base}${fail}`, stale: s.stale || syncedAt === null };
}

/** Interpret collector sync health into honest, source-checked UI state. */
export function interpretFreshness(data: Freshness | null, timeZone?: string): FreshnessView {
  if (!data) {
    return {
      kind: "unavailable", tone: "neutral", badge: "Freshness unavailable", headline: "Sync status unavailable",
      detail: "Could not check when collectors last synced. Last sync time is unavailable; counts and odds are not live.",
      asOf: null, missingKinds: [], sources: [], showBanner: true,
    };
  }
  const raw = data.sources ?? [];
  const asOf = validIso(data.as_of);
  const sources = raw.map((s, i) => sourceRow(s, i, timeZone));
  const missingKinds = EXPECTED.filter((k) => !raw.some((s) => s.kind === k));
  const staleSources = raw.filter((s) => s.stale || validIso(s.last_success_at) === null);

  if (data.status === "final") {
    const t = asOf ? `last synced ${formatFreshnessTime(asOf, timeZone)}` : "last sync time unavailable";
    const m = missingKinds.length > 0 ? ` No ${join(missingKinds)} sync recorded.` : "";
    return { kind: "final", tone: "neutral", badge: "Final data (release shipped)", headline: null, detail: `Final data (release shipped) · ${t}.${m}`, asOf, missingKinds, sources, showBanner: false };
  }
  if (data.status === "unknown" || raw.length === 0) {
    return {
      kind: "unknown", tone: "neutral", badge: "Freshness not known", headline: "Freshness not known",
      detail: "No collector sync records exist for this release yet. Last sync time is unavailable; counts and odds are not live.",
      asOf: null, missingKinds, sources: [], showBanner: true,
    };
  }
  if (data.status === "stale" || staleSources.length > 0) {
    const sourceNames = (list: SourceFreshness[]) => [
      ...new Set(list.map((s) => `${kindWord(s.kind)} (${systemLabel(s.system)})`)),
    ];
    const m = missingKinds.length > 0 ? ` No ${join(missingKinds)} sync has been recorded.` : "";
    if (asOf) {
      const names = sourceNames(staleSources);
      const who = names.length > 0 ? cap(join(names)) : "At least one source";
      const verb = names.length > 1 ? "have" : "has";
      const time = formatFreshnessTime(asOf, timeZone);
      return {
        kind: "stale", tone: "warning", badge: `Stale · data as of ${time}`, headline: `Data as of ${time}`,
        detail: `${who} ${verb} not synced since then. Counts and odds are from the last successful sync, not live.${m}`,
        asOf, missingKinds, sources, showBanner: true,
      };
    }
    const unsynced = sourceNames(staleSources.filter((s) => validIso(s.last_success_at) === null));
    const overdue = sourceNames(staleSources.filter((s) => validIso(s.last_success_at) !== null));
    let reason: string;
    if (unsynced.length > 0 && overdue.length > 0) {
      const uVerb = unsynced.length > 1 ? "have" : "has";
      const oPhrase = overdue.length > 1 ? "are past their freshness threshold" : "is past its freshness threshold";
      reason = `${cap(join(unsynced))} ${uVerb} not completed a sync yet, and ${join(overdue)} ${oPhrase}.`;
    } else if (unsynced.length > 0) {
      const uVerb = unsynced.length > 1 ? "have" : "has";
      reason = `${cap(join(unsynced))} ${uVerb} not completed a sync yet.`;
    } else if (overdue.length > 0) {
      const oPhrase = overdue.length > 1 ? "are past their freshness threshold" : "is past its freshness threshold";
      reason = `${cap(join(overdue))} ${oPhrase}, and the overall sync time is unavailable.`;
    } else {
      reason = "At least one source is stale, and the last sync time is unavailable.";
    }
    return {
      kind: "stale", tone: "warning", badge: "Stale · sync time unavailable", headline: "Data is stale · last sync time unavailable",
      detail: `${reason} Counts and odds are not live.${m}`,
      asOf: null, missingKinds, sources, showBanner: true,
    };
  }
  if (missingKinds.length > 0) {
    const missing = join(missingKinds);
    const note = asOf
      ? `Recorded sources synced as of ${formatFreshnessTime(asOf, timeZone)}, but no ${missing} sync has been recorded yet.`
      : `Last sync time is unavailable and no ${missing} sync has been recorded yet.`;
    return {
      kind: "partial", tone: "warning", badge: `Incomplete · ${missing} not yet synced`, headline: `No ${missing} sync recorded yet`,
      detail: `${note} Counts and odds are not complete live data.`, asOf, missingKinds, sources, showBanner: true,
    };
  }
  if (!asOf) {
    return {
      kind: "unknown", tone: "neutral", badge: "Sync time unavailable", headline: "Last sync time unavailable",
      detail: "Collectors did not report a last sync timestamp for this release. Counts and odds are not live.",
      asOf: null, missingKinds: [], sources, showBanner: true,
    };
  }
  const ages = raw.map((s) => s.age_minutes).filter((m): m is number => m !== null && Number.isFinite(m));
  const age = ages.length > 0 ? formatAge(Math.max(...ages)) : null;
  const time = formatFreshnessTime(asOf, timeZone);
  return {
    kind: "fresh", tone: "healthy", badge: age ? `Updated ${age}` : `Synced ${time}`, headline: null,
    detail: `Data as of ${time} (planning and code synced).`, asOf, missingKinds: [], sources, showBanner: false,
  };
}
