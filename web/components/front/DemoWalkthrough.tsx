"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { DEMO_CHAPTERS, DEMO_LENGTH, DEMO_MEDIA, activeChapterIndex, type DemoChapter } from "@/lib/front";

export function DemoWalkthrough({
  tourHref,
  chapters = DEMO_CHAPTERS,
}: {
  tourHref: string;
  chapters?: readonly DemoChapter[];
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [active, setActive] = useState(0);

  function jumpTo(index: number) {
    const chapter = chapters[index];
    if (!chapter) return;
    setActive(index);
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = chapter.seconds;
    const playing = el.play?.();
    if (playing && typeof playing.catch === "function") {
      playing.catch(() => {});
    }
  }

  function syncChapter() {
    const el = videoRef.current;
    if (!el) return;
    setActive(activeChapterIndex(chapters, el.currentTime));
  }

  return (
    <section aria-labelledby="recorded-demo-heading">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-action">Recorded demo</p>
      <h2 id="recorded-demo-heading" className="mt-2 font-heading text-3xl font-semibold tracking-tight">
        See it end to end in {DEMO_LENGTH}
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Five chapters recorded on live public data ({DEMO_MEDIA.recordedDate}), with voiceover and English captions.
      </p>
      <div className="mt-6 grid overflow-hidden rounded-2xl bg-ink text-white lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
        <div className="flex flex-col bg-[#0B1020]">
          <video
            ref={videoRef}
            controls
            preload="metadata"
            playsInline
            poster={DEMO_MEDIA.poster}
            onTimeUpdate={syncChapter}
            onSeeked={syncChapter}
            aria-label="Program Intelligence Platform recorded product walkthrough"
            className="aspect-video w-full bg-[#0B1020]"
          >
            <source src={DEMO_MEDIA.src} type="video/mp4" />
            <track
              kind="captions"
              src={DEMO_MEDIA.captions}
              srcLang="en"
              label="English captions"
              default
            />
          </video>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2.5 text-xs text-slate-300">
            <span>Duration {DEMO_LENGTH} · {chapters.length} chapters · Voiceover + captions</span>
            <span>Live public data · recorded {DEMO_MEDIA.recordedDate}</span>
          </div>
        </div>
        <div className="flex flex-col justify-between p-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-300">Chapters</p>
            <ol className="mt-3 space-y-1.5" aria-label="Walkthrough chapters">
              {chapters.map((c, i) => {
                const isCurrent = i === active;
                return (
                  <li key={c.at}>
                    <button
                      type="button"
                      onClick={() => jumpTo(i)}
                      aria-pressed={isCurrent}
                      className={`min-h-11 w-full rounded-lg px-3 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 ${
                        isCurrent
                          ? "border border-indigo-400/70 bg-action/35 text-white"
                          : "border border-transparent text-slate-200 hover:bg-white/5"
                      }`}
                    >
                      <span className="block text-[11px] font-medium text-indigo-200">{c.at}</span>
                      <span className="block text-sm font-semibold leading-snug">{c.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
          <Link
            href={tourHref}
            className="mt-4 inline-flex min-h-11 items-center px-3 text-sm font-semibold text-indigo-300 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
          >
            Prefer to explore? Try it live →
          </Link>
        </div>
      </div>
    </section>
  );
}
