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
- Run the **4-Step UI/UX Gap Check** (`.agents/skills/test-case-matrix/SKILL.md`) whenever building or testing functional components:
  1. Every backend rule/error has a visible UI control on screen.
  2. All 4 states are covered (**Loading**, **Empty / Zero items**, **Error**, **Success**).
  3. Every applicable role journey has its required controls.
  4. `FR-*` (`docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`) and `UX-*` (`docs/UI_UX_REQUIREMENTS_MATRIX.md`) rows match the actual screen.
- **Run Live Browser Function Verification** (via the `browser` subagent or Playwright) for user-facing features: open the live screen in the browser, walk through each affected role's flow (fill inputs, submit forms, verify live UI updates/toasts), and confirm zero console or failed API errors.

## 6. Reference Guides (Read When Needed)
- Design system: `@DESIGN.md`
- UI component skill: `.agents/skills/shadcn/SKILL.md`
- Functional requirements: `docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`
- UI/UX requirements: `docs/UI_UX_REQUIREMENTS_MATRIX.md`

## 7. Implementation Plan Standard (`writing-plans`)
Whenever you use the `writing-plans` skill to create a plan in `docs/superpowers/plans/YYYY-MM-DD-<feature-name>.md`, always follow this 6-part structure:
1. **Plan Header:** Include `Goal`, `Architecture`, `Tech Stack`, and `Spec` linking exact `FR-*` IDs (`docs/FUNCTIONAL_REQUIREMENTS_MATRIX.md`) and `UX-*` IDs (`docs/UI_UX_REQUIREMENTS_MATRIX.md`).
2. **Global Constraints:** State non-negotiable project rules (`DESIGN.md` tokens, `shadcn/ui` reuse, data-safety rules, and `npm run lint` / `npm run build` gates).
3. **Review Focus:** List the 5 most likely real-world edge cases or failure modes and pin each one to a test in the owning task.
4. **Failure Handling, Rollback & Failure Report:** Include the stop-at-gate rule (never start the next task on failing tests), root-cause debugging before editing, clean rollback to the last passing commit on blockers, and a `Failure Report` template (`Task & Step`, `Command Run`, `Observed Error`, `Root Cause`, `Rollback Status`, `Options to Proceed`).
5. **Distributed Implementation Tasks (TDD):** Split work into independently testable tasks, each listing exact `Files`, `Interfaces` (`Consumes` / `Produces`), and checkbox steps (`Write failing test` → `Verify fail` → `Implement` → `Verify pass` → `Commit`).
6. **Final Task — Integration, Browser Function Verification & Sign-Off:** Always end the plan with a dedicated verification task covering HTTP/integration tests, full static + unit + build runs (`vitest`, `eslint`, `npm run build`), **Live Browser Function Verification** (running Playwright / `browser` subagent walkthroughs to test forms, buttons, submissions, live UI updates, and zero console/API errors across affected roles), and updating the `Status` column in `docs/UI_UX_REQUIREMENTS_MATRIX.md`.

