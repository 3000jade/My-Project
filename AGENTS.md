# Project Rules (`AGENTS.md`)

## 1. About This Project
- **Main folders:** `frontend/` (website & user interface), `backend/` (server & logic), `shared/` (shared code), `supabase/` (database & migrations), and `docs/` (documentation).

## 2. How to Talk to Me
- Explain concepts, changes, and results in plain, conversational English.
- Avoid technical jargon, buzzwords, and complex metaphors.
- Explain things as if speaking to a complete beginner with zero background in the topic, and use everyday examples where helpful.

## 3. Always Do (Frontend & Design)
- **Follow the design guide:** Always read and strictly adhere to `@DESIGN.md` for all frontend UI components, color tokens, typography scales, spacing, and border radii.
- **Reuse UI components first:** Follow the `shadcn` skill (`.agents/skills/shadcn/SKILL.md`) and always reuse or add `shadcn/ui` components in `frontend/src/components/ui/` before building custom markup.
- **Keep page titles inline:** Render portal page titles inline inside `DashboardHeader` rather than stacked above page content so pages occupy the full workspace space.
- **Reuse shared helpers & layouts:**
  - Labels: `ACTION_LABELS`, `STATUS_LABELS`, and context helpers from `@/constants/uiLabels`
  - Animations: `fadeSlideReveal` and `AppMotionProvider` from `@/lib/motion`
  - Layouts: `PageContainer`, `SectionStack`, and `BentoGrid` from `@/components/ui/layout/LayoutPrimitives`
- **Protect all buttons (`DESIGN.md` Section 5.6 — Button Protection Standards):**
  - Disable with a loading spinner during async actions to block double-clicks.
  - Require a confirmation dialog for destructive actions (like deleting).
  - Keep at most one solid primary CTA per view or footer.
  - Set explicit `type="button"` on non-submit buttons.
  - Add `aria-label` on icon-only buttons.
  - Meet `44px` touch targets with `gap-2` spacing.
  - Enforce auth, RBAC, and rate-limiting on the backend.

## 4. Never Do
- Do NOT invent arbitrary utility values or unapproved styles outside `@DESIGN.md`.
- Do NOT add subtitles or descriptive helper lines under page titles unless the user explicitly asks for one.

## 5. Checks Before Finishing
- Run `npm run lint` in `frontend/` and resolve any `design-guardrails/*` warnings on files you create or edit.

## 6. Reference Guides (Read When Needed)
- Design system: `@DESIGN.md`
- UI component skill: `.agents/skills/shadcn/SKILL.md`

