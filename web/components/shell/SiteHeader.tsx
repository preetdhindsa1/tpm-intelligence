"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { commandItems, currentId, destinations, readLastSnapshot, subscribeLast, type LastProgram } from "./model";

const noLast = (): null => null;
const linkCls = "inline-flex min-h-11 items-center border-b-2 px-1 text-sm md:text-xs lg:text-sm";

export function SiteHeader({ login, signIn }: { login: string | null; signIn: boolean }) {
  const path = usePathname() ?? "/";
  const front = path === "/";
  const last = useSyncExternalStore(subscribeLast, readLastSnapshot, noLast);
  const [open, setOpen] = useState(false);
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === path;
  const searchBtn = useRef<HTMLButtonElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const closeSearch = () => { setOpen(false); searchBtn.current?.focus(); };
  const closeMenu = () => { setMenuPath(null); menuBtn.current?.focus(); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable);
      const chord = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if (chord && (open || !typing)) {
        e.preventDefault();
        if (open) closeSearch();
        else setOpen(true);
      } else if (e.key === "Escape" && open) closeSearch();
      else if (e.key === "Escape" && menuOpen) closeMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, menuOpen]);
  const dest = destinations(path, last);
  const here = currentId(path);
  const cockpit = dest.find((d) => d.id === "cockpit")?.href ?? "/portfolio";
  return (
    <header className="bg-ink text-white">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-3 px-4 py-1 sm:px-6 md:py-0 lg:gap-x-4">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-heading text-sm font-semibold sm:text-base">
          <span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-md bg-[#6366F1]" />
          <span>Program Intelligence</span>
        </Link>
        <div className="ml-auto flex items-center gap-2 md:order-last">
          {front && !login && signIn && (
            <Link href="/api/auth/signin" prefetch={false} className="hidden min-h-11 items-center text-sm text-slate-200 hover:text-white md:inline-flex">Sign in</Link>
          )}
          {front && (
            <Link href={cockpit} className="inline-flex min-h-11 items-center rounded-md bg-action px-3 text-xs font-medium text-white hover:bg-action/90 sm:text-sm">
              <span className="hidden sm:inline">Open the live demo</span>
              <span className="sm:hidden">Live demo</span>
            </Link>
          )}
          {!front && (
            <span className="hidden min-h-11 items-center gap-1.5 text-xs text-slate-200 lg:inline-flex lg:text-sm" title="Collectors poll the sources every few minutes. Each page shows its data-as-of time.">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400" />
              Live
            </span>
          )}
          {!front && (
            <button ref={searchBtn} type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md border border-white/25 px-2.5 text-xs sm:px-3 sm:text-sm" onClick={() => setOpen(true)}>
              <span>Search<span className="sr-only"> pages</span></span>
              <kbd aria-hidden="true" className="hidden text-xs text-slate-300 sm:inline">⌘K</kbd>
            </button>
          )}
          {login && (
            <span className="inline-flex min-h-11 items-center gap-2 text-sm">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15" aria-label={`Signed in as ${login}`}>{login.slice(0, 1).toUpperCase()}</span>
              <Link href="/api/auth/signout" prefetch={false} className="hidden min-h-11 items-center text-slate-200 hover:underline md:inline-flex">Sign out</Link>
            </span>
          )}
          <button
            ref={menuBtn}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-white/25 px-2.5 text-sm font-medium md:hidden"
            onClick={() => setMenuPath(menuOpen ? null : path)}
          >
            {menuOpen ? <>Close<span className="sr-only"> menu</span></> : <><span className="sr-only">Open </span>Menu</>}
          </button>
        </div>
        <nav
          id="main-nav"
          aria-label="Main"
          className={`${
            menuOpen ? "flex w-full flex-col border-t border-white/10 py-2" : "hidden"
          } md:flex md:w-auto md:flex-row md:flex-wrap md:items-center md:gap-x-3 md:border-0 md:py-0`}
        >
          {dest.map((d) => (
            <Link
              key={d.id}
              href={d.href}
              aria-current={here === d.id ? "page" : undefined}
              onClick={() => setMenuPath(null)}
              className={`${linkCls} ${here === d.id ? "border-white font-medium text-white" : "border-transparent text-slate-200 hover:text-white"}`}
            >
              {d.label}
            </Link>
          ))}
          {menuOpen && front && !login && signIn && (
            <Link href="/api/auth/signin" prefetch={false} onClick={() => setMenuPath(null)} className="inline-flex min-h-11 items-center px-1 text-sm text-slate-200 hover:text-white md:hidden">
              Sign in
            </Link>
          )}
          {menuOpen && login && (
            <Link href="/api/auth/signout" prefetch={false} onClick={() => setMenuPath(null)} className="inline-flex min-h-11 items-center px-1 text-sm text-slate-200 hover:text-white md:hidden">
              Sign out
            </Link>
          )}
        </nav>
      </div>
      {open && <CommandPalette path={path} last={last} onClose={closeSearch} />}
    </header>
  );
}

function CommandPalette({ path, last, onClose }: { path: string; last: LastProgram | null; onClose: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const items = useMemo(() => {
    const all = commandItems(path, last);
    const n = q.trim().toLowerCase();
    return n ? all.filter((item) => item.label.toLowerCase().includes(n)) : all;
  }, [path, last, q]);
  const active = items.length > 0 ? Math.min(i, items.length - 1) : -1;
  useEffect(() => input.current?.focus(), []);
  const go = (href: string) => { onClose(); router.push(href); };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-16 sm:pt-24">
      <button type="button" tabIndex={-1} aria-label="Close search" className="absolute inset-0 bg-ink/70" onClick={onClose} />
      <div ref={dialog} role="dialog" aria-modal="true" aria-label="Search" className="relative w-full max-w-lg rounded-lg bg-white text-slate-900 shadow-xl"
        onKeyDown={(e) => {
          if (e.key !== "Tab" || !dialog.current) return;
          const nodes = [...dialog.current.querySelectorAll<HTMLElement>("a, button, input")];
          const first = nodes[0];
          const lastNode = nodes[nodes.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastNode?.focus(); }
          else if (!e.shiftKey && document.activeElement === lastNode) { e.preventDefault(); first?.focus(); }
        }}>
        <div className="flex items-center border-b">
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-activedescendant={active >= 0 ? `command-option-${active}` : undefined}
            value={q}
            aria-label="Search pages"
            placeholder="Search pages"
            className="min-h-11 w-full px-4 py-3 text-sm"
            onChange={(e) => { setQ(e.target.value); setI(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setI((n) => Math.min(n + 1, Math.max(items.length - 1, 0))); }
              if (e.key === "ArrowUp") { e.preventDefault(); setI((n) => Math.max(n - 1, 0)); }
              if (e.key === "Enter" && active >= 0 && items[active]) go(items[active].href);
            }}
          />
          <button type="button" onClick={onClose} className="min-h-11 min-w-11 shrink-0 px-3 text-xs font-medium text-slate-600 hover:text-slate-900">
            Close
          </button>
        </div>
        <ul id="command-palette-list" role="listbox" aria-label="Pages" className="max-h-80 overflow-auto py-2">
          {items.length === 0 && <li role="none" className="px-4 py-3 text-sm text-slate-600">No matches</li>}
          {items.map((entry, n) => (
            <li key={`${entry.href}-${entry.label}`} role="none">
              <a
                id={`command-option-${n}`}
                role="option"
                aria-selected={n === active}
                href={entry.href}
                className={`flex min-h-11 items-center px-4 text-sm ${n === active ? "bg-indigo-50 text-action" : ""}`}
                onMouseEnter={() => setI(n)}
                onClick={(e) => { e.preventDefault(); go(entry.href); }}
              >
                {entry.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
