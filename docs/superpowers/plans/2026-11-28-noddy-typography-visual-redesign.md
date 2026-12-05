# Noddy Typography and Visual Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Consolidate the Noddy website into a readable, coherent and responsive visual system while preserving its content, routes, APIs and backend.

**Architecture:** Keep the existing plain HTML, CSS and JavaScript application. Extend the existing CSS token layer, preserve the render functions in `site novo/app.js`, and verify user-visible behavior with the real Express server and Puppeteer.

**Tech Stack:** Static HTML, CSS, vanilla JavaScript, Express, Puppeteer.

**Spec:** User request in the current Codex task, including the completed Phase 2 audit.

## Global Constraints

- Preserve all text, numbers, routes, APIs and backend behavior.
- Add no dependency, framework or client-side library.
- Use Sora for headings, Inter for body text and JetBrains Mono only for code and commands.
- Define a fluid type scale in CSS variables and use no more than H1, H2 and H3 display levels.
- Use one accent color, neutral backgrounds/text and one state color.
- Keep body copy at 16–18 px, line-height 1.6 and maximum 65ch.
- Keep the primary “Adicionar ao Discord” action visible near the top and repeat it near the end.
- Preserve visible focus, reduced motion and WCAG AA contrast.
- Verify at 375, 768 and 1280 px for three visual cycles.

## Review Focus

- At 375 px, the primary CTA must appear before the large Discord demonstration and remain reachable without horizontal scrolling.
- Long Portuguese headings must wrap without clipping at 200% text size and 320 px width.
- Text/background color combinations must remain at WCAG AA contrast.
- The mobile menu must scroll, close with Escape and return focus to its trigger.
- Static prototypes must load their Noddy assets from their real location.

---

### Task 1: Visual contract tests

**Files:**
- Create: `scripts/test-site-visual-system.js`
- Modify: `package.json`

- [ ] Write browser assertions for font roles, CTA order, horizontal overflow, minimum readable text, focus visibility and reduced motion.
- [ ] Run the test and confirm it fails against the audited implementation.

### Task 2: Main-site design system and typography

**Files:**
- Modify: `site novo/index.html`
- Modify: `site novo/styles.css`

- [ ] Replace the font request and define the tokenized type, color, space, radius, shadow and motion system.
- [ ] Apply the type scale and shared micro-label treatment throughout existing components.
- [ ] Correct failing contrast combinations and command typography.
- [ ] Run the visual contract test until it passes.

### Task 3: Responsive hierarchy and accessibility

**Files:**
- Modify: `site novo/styles.css`
- Modify only if required: `site novo/app.js`, `site novo/index.html`

- [ ] Make the mobile layout content-first without CSS reordering of interactive content.
- [ ] Keep the CTA visible before the demonstration and standardize section rhythm.
- [ ] Verify menu, focus, labels, heading outline, 320 px reflow and reduced motion.
- [ ] Run the visual contract test and the existing website test.

### Task 4: Static prototype cleanup

**Files:**
- Modify: `art-direction-prototypes/claude/cinematic.html`
- Modify: `art-direction-prototypes/claude/playground.html`
- Modify: `art-direction-prototypes/claude/atelier.html`

- [ ] Consolidate type roles and remove mixed italic families inside headings.
- [ ] Fix mascot asset paths and minimum mobile text sizes.
- [ ] Verify each file at 375 px without missing images or horizontal overflow.

### Task 5: Three visual review cycles

**Files:**
- Screenshots only: `output/site-audit/cycle-{1,2,3}/`

- [ ] Cycle 1: inspect 375, 768 and 1280 px; fix hierarchy and overflow.
- [ ] Cycle 2: inspect typography, spacing, focus and contrast; fix regressions.
- [ ] Cycle 3: inspect final composition, keyboard flow and reduced motion.
- [ ] Run the complete project test suite and record any unrelated failures.

