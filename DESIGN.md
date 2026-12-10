---
name: Human Shelter Realty
description: Soft Minimalist SaaS & Architectural Real Estate Ledger
colors:
  primary: "#0F766E"
  primary-hover: "#115E59"
  primary-tint: "#CCFBF1"
  accent: "#F68E61"
  accent-hover: "#E5794A"
  accent-tint: "#FDF2EE"
  background: "#F8FAFC"
  surface: "#FFFFFF"
  surface-variant: "#F1F5F9"
  on-surface: "#1E293B"
  on-surface-variant: "#64748B"
  outline: "#E2E8F0"
  outline-variant: "#CBD5E1"
typography:
  display:
    fontFamily: "Figtree Variable, Inter, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.22
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Figtree Variable, Inter, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.28
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Figtree Variable, Inter, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Figtree Variable, Inter, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: "0em"
  label:
    fontFamily: "Figtree Variable, Inter, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: "0.05em"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "40px"
  button-accent-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "40px"
  input-default:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "40px"
  card-default:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: "24px"
---

# DESIGN.md — Human Shelter Realty

> **Stack:** React 19 · Tailwind CSS v4 (`@tailwindcss/vite`) · `shadcn/ui`  
> **Source of Truth:** [`frontend/src/index.css`](./frontend/src/index.css) · **Extended Portal & Wizard Specs:** [`.impeccable/design-full.md`](./.impeccable/design-full.md)

## Overview

Human Shelter Realty uses a **Soft Minimalist SaaS & Architectural Real Estate Ledger** aesthetic: generous whitespace, crisp `1px` hairline borders (`#E2E8F0`), and clear typographic contrast on a cool alabaster canvas (`#F8FAFC`). Primary Teal (`#0F766E`) anchors navigation and primary actions, while Architectural Terracotta (`#F68E61`) is reserved for high-priority conversion callouts.

## Colors

| Role | Token | Light | Dark | Tailwind | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Canvas | `--color-background` | `#F8FAFC` | `#0F172A` | `bg-background` | Root page & portal ground |
| Surface | `--color-surface` | `#FFFFFF` | `#1E293B` | `bg-surface` | Cards, tables, modals, inputs |
| Muted Surface | `--color-surface-variant` | `#F1F5F9` | `#334155` | `bg-surface-variant` | Secondary containers, headers |
| Hairline | `--color-outline` | `#E2E8F0` | `#334155` | `border-outline` | `1px` card & input borders |
| Strong Border | `--color-outline-variant` | `#CBD5E1` | `#475569` | `border-outline-variant` | Hovered inputs, dividers |
| Primary Ink | `--color-on-surface` | `#1E293B` | `#F8FAFC` | `text-on-surface` | Headings, body, table values |
| Muted Ink | `--color-on-surface-variant` | `#64748B` | `#94A3B8` | `text-on-surface-variant` | Labels, helper text, metadata |
| Primary Teal | `--color-primary` | `#0F766E` | `#14B8A6` | `bg-primary` | Primary CTAs, active nav, rings |
| Primary Hover | `--color-primary-hover` | `#115E59` | `#0D9488` | `hover:bg-primary-hover` | Primary button & link hover |
| Primary Tint | `--color-tertiary-container` | `#CCFBF1` | `#134E4A` | `bg-tertiary-container` | Selected rows, filter chips |
| Terracotta | `--color-accent` | `#F68E61` | `#F68E61` | `bg-accent` | Conversion callouts & badges |
| Accent Hover | `--color-accent-hover` | `#E5794A` | `#E5794A` | `hover:bg-accent-hover` | Hover for terracotta fills |

Status pairs: **Success** (`bg-emerald-50 text-emerald-700 border-emerald-200`), **Warning** (`bg-amber-50 text-amber-700 border-amber-200`), **Danger** (`bg-red-50 text-red-600 border-red-200`), **Info** (`bg-blue-50 text-blue-700 border-blue-200`), **Neutral** (`bg-slate-100 text-slate-600 border-slate-200`).

## Typography

- **Family:** `'Figtree Variable', 'Inter', -apple-system, sans-serif` (`tabular-nums` on table prices, lot areas, counts).
- **Wrapping:** `html { font-size: 100%; }`; `text-wrap: balance` on headings; `text-wrap: pretty` on paragraphs; `max-w-prose` (`45ch–75ch`) on public/legal prose.
- **Scale (1.250):** Display `text-3xl sm:text-4xl font-bold tracking-tight` (`36px`), H1 `text-h1 font-bold tracking-tight` (`24–28px`), H2 `text-xl font-semibold tracking-tight` (`20px`), H3 `text-base font-semibold` (`16px`), Body `text-sm` (`14px`), Label `text-xs font-medium uppercase tracking-wider` (`12px`).

## Layout

- **8px Grid:** `4px` (`1`, icon pairs only), `8px` (`2`), `16px` (`4`), `24px` (`6`), `32px` (`8`), `40px` (`10`), `48px` (`12`).
- **Containers:** Public `max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8`; Portal `w-full min-w-0 max-w-full p-4 md:p-6 lg:p-8` (`w-64` sidebar, `h-16` sticky header).
- **Portal Titles & Bento:** Portal titles sit inline in `DashboardHeader` with **no** subtitle (`AGENTS.md`); use `BentoGrid` (`lg:col-span-8` main + `lg:col-span-4` rail).

## Elevation & Depth

- **Level 0:** `shadow-none border border-outline` (inputs, tables, sidebars) · **Level 1:** `shadow-xs border border-outline` (cards, filter bars) · **Level 2:** `shadow-md` (hover cards, popovers, pins) · **Level 3:** `shadow-xl` (dialogs, drawers).
- **Maps:** Isolate Leaflet/Google Maps containers with `isolation: isolate; z-index: 0`.

## Shapes

- **Radii:** `rounded-sm` (`4px`), `rounded-lg` (`8px`, buttons/inputs/tables), `rounded-xl` (`12px`, cards/modals), `rounded-full` (avatars/chips).
- **Heights:** `h-10` (`40px`) inputs/buttons, `min-h-11 min-w-11` (`44px`) touch targets, `h-12` (`48px`) hero CTAs, `h-14` (`56px`) search bar.

## Components

- **shadcn/ui Setup (`frontend/components.json`):** Style `base-luma`, `lucide-react` icons, `neutral` base. Components in `frontend/src/components/ui/` mix Base UI primitives (e.g. `Select`, using `render={...}`) and Radix primitives (e.g. `Button`, using `asChild`) — check the component file before passing polymorphic props.
- **Variants:** `Button` supports `default` (Teal), `terracotta` (`coral` alias), `secondary` (muted surface), `outline`, `ghost`, `destructive`. `Badge` supports `default`, `primary`, `terracotta` (`coral` alias), `secondary`, `outline`, `success`, `warning`, `destructive`.
- **Shared Helpers:** Reuse `KpiCard`, `PageContainer`/`BentoGrid` (`LayoutPrimitives`), `ACTION_LABELS`/`STATUS_LABELS` (`uiLabels`), and `AppMotionProvider`/`fadeSlideReveal` (`motion.js`).
- **Button Protection:** Spinner + disable on async submit; `Dialog`/`AlertDialog` for destructive actions; max **one** solid `bg-primary` CTA per view/footer; `type="button"` on non-submit buttons; `aria-label` on icon buttons; `focus-visible:ring-2 focus-visible:ring-primary/20`.
- **States:** Cover Loading (`Skeleton`), Empty (`EmptyState`), Error (`Alert` + `Retry`), and Success.

## Do's and Don'ts

- **Do** use semantic tokens (`bg-primary`, `bg-accent`, `bg-surface`, `text-on-surface`, `border-outline`), pair `#FFFFFF` text on `#F68E61` terracotta, and guard animations with `prefers-reduced-motion`.
- **Don't** use arbitrary pixel utilities (`p-[13px]`), off-token hexes, raw `<button>`/`<input>`/`<select>` outside `components/ui/`, slash labels (`Price / Rent`), or `outline-none` without `focus-visible:ring-*`.
