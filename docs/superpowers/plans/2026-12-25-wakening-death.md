# Wakening death Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add one OFFICER archive document recording an unexplained death during the pioneer crew's revival.

**Architecture:** A single new Markdown file in the `archive` content collection, attached to the Ryugu `arrival`
timeline event. No code, schema or test changes: the portal lists, locks and renders archive files generically, and
`checkLoreLinks` (run at build) validates the event link.

**Tech Stack:** Astro content collections, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-wakening-death-design.md`

## Global Constraints

- Text exactly as the spec's draft; any wording change goes back to the owner first.
- No middle dot "·" anywhere in the text.
- No change to the front (Ryugu stays at 112 volunteers, crew 112), no new password or clue, no other document touched.

## Review Focus

- A CREW-cleared visitor opening `/portal/archive/revival-log` sees the locked state, not the text (covered generically by `portal.spec.ts`; check by hand once).
- The empty "Cause of death:" line survives Markdown rendering as a visible line, not swallowed into the next paragraph.
- The redaction blocks `███` render as redactions like the other documents.

---

### Task 1: Revival log document

**Files:**
- Create: `src/content/archive/revival-log.md`
- Create: `docs/superpowers/specs/2026-12-25-wakening-death-design.md` (already written; commit with this task)

- [ ] **Step 1: Write `src/content/archive/revival-log.md`** with the frontmatter and body copied verbatim from the spec's "Draft text" block.
- [ ] **Step 2: Run `npx astro check`.** Expected: 0 errors (an `arrival` link error would mean the event id is wrong).
- [ ] **Step 3: Run `npx vitest run`.** Expected: all pass (`no-placeholders.test.ts` included).
- [ ] **Step 4: Build and look.** `npm run build`, then open `/portal/archive/revival-log` with OFFICER clearance and check the Review Focus items by eye; with CREW clearance it is locked.
- [ ] **Step 5: Run `npx playwright test tests/e2e/portal.spec.ts tests/e2e/walkthrough.spec.ts`** (export the local-libs `LD_LIBRARY_PATH` first). Expected: all pass.
- [ ] **Step 6: Commit**

```bash
git add src/content/archive/revival-log.md docs/superpowers/specs/2026-12-25-wakening-death-design.md docs/superpowers/plans/2026-12-25-wakening-death.md
git commit -m "feat: archive holds a revival log with an unexplained death"
```
