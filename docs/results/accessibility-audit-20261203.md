# Accessibility, Keyboard, and Responsive Audit — 2026-12-03

- **Date (UTC):** 2026-12-03
- **Tooling:** `axe-core` 4.14.1 via `playwright-core` 1.65.2 and headless Google Chrome 157.0.8103.50
- **Standards checked:** `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `best-practice`
- **Viewports checked:** Desktop (`1280×800`), Tablet (`768×1024`), Phone (`390×844`)
- **Targets scanned:**
  - Live app (before): `https://program-intelligence-platform-109199755245.us-central1.run.app` (2026-12-03T21:59:46Z)
  - Local build (before, `origin/main` `000c6dd`): `http://127.0.0.1:3011` backed by live read-only API `https://tpm-api-109199755245.us-central1.run.app` (2026-12-03T21:59:46Z)
  - Local build (after, branch `cursor/wave7-accessibility-audit`): `http://127.0.0.1:3011` backed by the same live read-only API (2026-12-03T22:17:58Z)
  - Live app (after deploy): **TBD (not yet measured)** — requires deploying this PR to Cloud Run first.

## Summary (17 routes)

| Metric | Live (before) | Local (before) | Local (after) | Live (after) |
|---|---:|---:|---:|---|
| Routes scanned (all HTTP 200) | 17 | 17 | 17 | TBD (not yet measured) |
| axe-core WCAG A/AA violation nodes (desktop) | 14 | 14 | **0** | TBD (not yet measured) |
| axe-core WCAG A/AA violation rule instances | 7 | 7 | **0** | TBD (not yet measured) |
| axe-core best-practice violation nodes (desktop) | 3 | 3 | **0** | TBD (not yet measured) |
| axe-core violations at phone (390px) & tablet (768px) (9 primary routes + mobile menu open) | TBD (not yet measured) | TBD (not yet measured) | **0** | TBD (not yet measured) |
| axe-core violations with Command Palette (`⌘K`) open | TBD (not yet measured) | TBD (not yet measured) | **0** | TBD (not yet measured) |
| Skip link (`Skip to content`) moves focus to `<main id="content">` | 0 / 17 | 0 / 17 | **17 / 17** | TBD (not yet measured) |
| Command Palette focus trap + Escape focus restoration (non-front routes) | 16 / 16 | 16 / 16 | **16 / 16** | TBD (not yet measured) |
| Max horizontal overflow at phone (390px) / tablet (768px) | 0 px / 0 px | 0 px / 0 px | **0 px / 0 px** | TBD (not yet measured) |
| Max header height at phone (390px) / tablet (768px) | 176 px / 132 px | 176 px / 132 px | **52 px / 88 px** | TBD (not yet measured) |
| `<th>` elements missing `scope="col"` (across 17 routes) | 69 | 69 | **0** | TBD (not yet measured) |
| Non-prose interactive targets `< 44×44 px` (desktop / phone) | 43 / 40 | 43 / 40 | **2 / 2** | TBD (not yet measured) |
| Unlabeled form controls | 0 | 0 | **0** | TBD (not yet measured) |

> Note on the 2 remaining `< 44×44 px` non-prose items: (1) a native `<input type="checkbox">` on `/update` that sits inside a `min-h-11` (`≥44 px`) `<label>` hit target, and (2) the inline `#6395` issue link inside `<h1>` on `/projects/kubernetes/releases/v1.38/features/6395`.

## Per-route before and after counts

| Route | Live before (WCAG / BP) | Local before (WCAG / BP) | Local after (WCAG / BP) | Before issue details |
|---|---:|---:|---:|---|
| `/` (Front page) | 7 / 0 | 7 / 0 | **0 / 0** | `color-contrast` (7): `HowItWorks` step numbers `01`–`07` (`text-slate-400` on white = 2.56:1) |
| `/portfolio` | 1 / 0 | 1 / 0 | **0 / 0** | `color-contrast` (1): `Data as of …` (`text-slate-500` on `#f6f7f9` = 4.43:1) |
| `/projects/kubernetes/releases/v1.38` (Live Cockpit) | 0 / 0 | 0 / 0 | **0 / 0** | — |
| `/projects/kubernetes/releases/v1.38/simulate` (Decision Studio) | 3 / 0 | 3 / 0 | **0 / 0** | `color-contrast` (2): `OutcomeCard` range `opacity-75` (3.93:1 / 3.50:1); `link-in-text-block` (1): `executive update` link without underline |
| `/pdlc` (AI-native PDLC) | 0 / 0 | 0 / 0 | **0 / 0** | — |
| `/connect` (Connect your tools) | 0 / 0 | 0 / 0 | **0 / 0** | — |
| `/connect/organization` | 0 / 0 | 0 / 0 | **0 / 0** | — |
| `/projects/kubernetes/releases/v1.38/raid` | 1 / 0 | 1 / 0 | **0 / 0** | `color-contrast` (1): keyboard-shortcut hint (`text-slate-500` on `#f6f7f9` = 4.43:1) |
| `/projects/kubernetes/releases/v1.38/readiness` | 0 / 0 | 0 / 0 | **0 / 0** | — |
| `/projects/kubernetes/releases/v1.38/retro` | 0 / 1 | 0 / 1 | **0 / 0** | `page-has-heading-one` (1): missing-retro 404 fallback returned `<p>` without `<h1>` |
| `/projects/kubernetes/releases/v1.38/dependencies` | 1 / 0 | 1 / 0 | **0 / 0** | `color-contrast` (1): Legend `warning` text (`#b88a0e` on white = 3.14:1) |
| `/projects/kubernetes/releases/v1.38/update` | 0 / 0 | 0 / 0 | **0 / 0** | — |
| `/projects/kubernetes/releases/v1.38/links` | 0 / 0 | 0 / 0 | **0 / 0** | — |
| `/projects/kubernetes/releases/v1.38/features/6395` | 1 / 0 | 1 / 0 | **0 / 0** | `color-contrast` (1): `LiveRefresh` status (`text-slate-500` on `#f6f7f9` = 4.43:1) |
| `/projects/kubernetes/releases/v1.37/retro` | 0 / 1 | 0 / 1 | **0 / 0** | `page-has-heading-one` (1): missing-retro 404 fallback without `<h1>` |
| `/projects/kafka/releases/4.4.0` | 0 / 0 | 0 / 0 | **0 / 0** | — |
| `/projects/kafka/releases/4.4.0/retro` | 0 / 1 | 0 / 1 | **0 / 0** | `page-has-heading-one` (1): missing-retro 404 fallback without `<h1>` |

## Keyboard-only pass findings and fixes

- **Skip link:** `<main id="content">` previously lacked `tabIndex={-1}`, leaving focus on `<body>` after pressing Enter on `Skip to content`. Added `tabIndex={-1}` so focus reliably lands on `#content` (verified 17/17 routes).
- **Visible focus on dark surfaces:** Global `:focus-visible` (`#4f46e5`) had ~2.63:1 contrast on dark `bg-ink` (`#0B1020`) headers, hero, PDLC banner, and Time Machine. Added `.bg-ink :focus-visible` with `#a5b4fc` (~9.8:1 on `#0B1020`).
- **Command Palette (`⌘K`):** Backdrop button now has `tabIndex={-1}`, dialog has a visible `Close` button, and input/list use WAI-ARIA `combobox`/`listbox`/`role="option"` + `aria-activedescendant` with zero nested-interactive elements. Escape closes and restores focus to the Search trigger.
- **Tablists (`RaidTabs`, `LinkQueue`):** Added `ArrowLeft`, `ArrowRight`, `Home`, and `End` keyboard navigation, roving `tabIndex`, `aria-controls`, and `role="tabpanel"` with `aria-labelledby`.
- **Charts and dependency map (`DelayChart`, `OutcomeChart`, `DependencyMap`):** Added descriptive `<figure role="img" aria-label="…">` summaries to Recharts containers, `role="region" aria-label="Feature dependency map"` around ReactFlow, `aria-hidden="true"` on decorative swatches, and `min-h-11` on `Show as table` summaries with scoped fallback tables.
- **Scrollable data tables:** Added `tabIndex={0}`, `role="region"`, descriptive `aria-label`, and `scope="col"` to every table header across Portfolio, Live Cockpit, Decision Studio, Dependencies, Feature detail, PDLC, and Connect.
- **Form controls (`DecisionForm`, `ExecUpdate`, `Simulator`, `LinkQueue`):** Wrapped `DecisionForm` radio options in `<fieldset>`/`<legend>`, added `role="alert"` to error banners, enlarged buttons/selects/inputs/labels to `min-h-11`, and added underlines to inline links inside prose paragraphs (`Simulator`, `Me`, `RiskNote`, `Live Cockpit` brief).

## Phone (390px) and tablet (768px) layout checks

- **Header navigation:** Previously wrapped to 4 rows (176 px tall) on 390 px phones and 3 rows (132 px tall) on 768 px tablets. Added a responsive disclosure `Menu` toggle below `md` (`<768px`) with `aria-expanded`, `aria-controls="main-nav"`, Escape dismissal, and route-change auto-close. Phone header dropped to **52 px (1 row)** and tablet header dropped to **88 px (2 compact rows)**.
- **Portfolio table on phones:** Previously rendered a `min-w-[960px]` table that clipped 4 of 5 columns on 390 px phones. Added a stacked card layout below `md` (`md:hidden`) while preserving the full table for tablet/desktop (`hidden md:block`).
- **Touch targets:** Raised `CockpitTabs` (`RAID`/`Retro` width), `DependencyMap` filter chips + ReactFlow zoom buttons (`44×44 px`), `DependencySummary` link, `dependencies/page.tsx` toggle, `Simulator` `Show` button + saved scenario checkbox labels, and `ExecUpdate` / `LinkQueue` controls to `≥44 px`.
- **Horizontal overflow:** `0 px` across all 17 routes on desktop, tablet, and phone.

## Not measured (TBD)

- **Post-deploy live Cloud Run scan:** TBD (not yet measured until this PR is merged and deployed).
- **Authenticated / approver-only flows in the live browser** (signed-in `ExecUpdate` edit/approve mode, `ReviewQueue` confirm/edit/reject form, `DecisionForm` submit, `LinkQueue` confirm/reject): not scanned live because the audit ran unauthenticated against public read-only data; verified via Vitest unit tests and code inspection.
- **Real assistive-technology screen-reader pass** (VoiceOver / NVDA / TalkBack): TBD (not yet measured on a headless Linux VM).
