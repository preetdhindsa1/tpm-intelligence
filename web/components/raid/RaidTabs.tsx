"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import type { RaidList, RaidSummary } from "@/lib/api-raid";
import { ReviewQueue } from "./ReviewQueue";
import { Tracker } from "./Tracker";

export function RaidTabs({ queue, summary, tracker }: { queue: RaidList; summary: RaidSummary; tracker: RaidList }) {
  const [tab, setTab] = useState<"queue" | "tracker">("queue");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabs = [
    { id: "queue" as const, label: "Waiting for review" },
    { id: "tracker" as const, label: "Tracker" },
  ];

  function onTabKeyDown(e: KeyboardEvent, index: number) {
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    setTab(tabs[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="RAID" className="flex gap-5 border-b border-slate-200">
        {tabs.map((t, index) => (
          <button
            key={t.id}
            ref={(el) => { refs.current[index] = el; }}
            id={`raid-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`raid-panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKeyDown(e, index)}
            className={`-mb-px min-h-11 min-w-11 border-b-2 px-2 text-sm ${tab === t.id ? "border-action font-medium text-action" : "border-transparent text-slate-600"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id={`raid-panel-${tab}`} role="tabpanel" aria-labelledby={`raid-tab-${tab}`}>
        {tab === "queue" ? <ReviewQueue queue={queue} summary={summary} /> : <Tracker list={tracker} />}
      </div>
    </div>
  );
}
