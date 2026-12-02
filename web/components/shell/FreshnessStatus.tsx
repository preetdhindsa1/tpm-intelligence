"use client";

import { useSyncExternalStore } from "react";
import type { Freshness } from "@/lib/api";
import { formatFreshnessTime, interpretFreshness, type FreshnessTone } from "@/lib/freshness";

const noop = () => () => {};
const PILL: Record<FreshnessTone, string> = {
  healthy: "bg-healthy-bg text-healthy",
  warning: "bg-warning-bg text-warning",
  neutral: "bg-slate-100 text-slate-700",
};
const BANNER: Record<FreshnessTone, string> = {
  healthy: "border-emerald-200 bg-healthy-bg text-healthy",
  warning: "border-amber-200 bg-warning-bg text-warning",
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
};
const CHIP_OK = "border border-emerald-200 bg-white/85 text-healthy";
const CHIP_STALE = "border border-amber-400 bg-white text-warning";

/** Renders UTC on SSR and switches to the viewer's local time zone on the client. */
function useViewerTimeZone(override?: string): string | undefined {
  const isClient = useSyncExternalStore(noop, () => true, () => false);
  return override ?? (isClient ? undefined : "UTC");
}

/** Inline freshness pill and honest data-as-of text for the release header meta line. */
export function FreshnessMeta({ freshness, timeZone }: { freshness: Freshness | null; timeZone?: string }) {
  const tz = useViewerTimeZone(timeZone);
  const view = interpretFreshness(freshness, tz);
  return (
    <>
      <span className={`rounded-full px-2.5 py-0.5 font-medium ${PILL[view.tone]}`} title={view.detail}>{view.badge}</span>
      {view.asOf && (view.kind === "fresh" || view.kind === "final") && (
        <span>Data as of <time dateTime={view.asOf}>{formatFreshnessTime(view.asOf, tz)}</time></span>
      )}
      {!view.asOf && view.kind === "final" && <span>Last sync time unavailable</span>}
    </>
  );
}

/** Warning or info banner shown when data is stale, missing a source stream, unknown, or unavailable. */
export function FreshnessBanner({ freshness, timeZone }: { freshness: Freshness | null; timeZone?: string }) {
  const tz = useViewerTimeZone(timeZone);
  const view = interpretFreshness(freshness, tz);
  if (!view.showBanner) return null;
  return (
    <div role="status" className={`rounded-xl border px-4 py-3 text-sm ${BANNER[view.tone]}`}>
      {view.headline && <p className="font-semibold">{view.headline}</p>}
      <p className={view.headline ? "mt-0.5" : undefined}>{view.detail}</p>
      {(view.sources.length > 0 || view.missingKinds.length > 0) && (
        <ul className="mt-2 flex flex-wrap gap-2 text-xs">
          {view.sources.map((s) => (
            <li
              key={s.key}
              data-stale={s.stale ? "true" : "false"}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 ${s.stale ? CHIP_STALE : CHIP_OK}`}
            >
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${s.stale ? "bg-amber-600" : "bg-emerald-600"}`} />
              <span className="font-semibold">{s.label}:</span> {s.statusText}
            </li>
          ))}
          {view.missingKinds.map((k) => (
            <li
              key={`missing:${k}`}
              data-stale="true"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 ${CHIP_STALE}`}
            >
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-amber-600" />
              <span className="font-semibold">{k === "planning" ? "Planning" : "Code"}:</span> not recorded
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
