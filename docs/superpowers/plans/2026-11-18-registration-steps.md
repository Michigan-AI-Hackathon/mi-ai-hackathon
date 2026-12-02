# Registration Steps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guide students through profile completion, payment, and team participation in three clear steps, with profile maintenance on its own route.

**Architecture:** Retain existing profile, payment, and team state fields as the progression source. Reduce the onboarding form to profile-only sections, add a `/profile` edit route that reuses it in settings mode, and update the dashboard to derive Profile → Payment → Team status from `onboarded_at`, `paid_at`, and team membership.

**Tech Stack:** Next.js App Router, React, TypeScript, Supabase, Stripe.

**Spec:** `docs/superpowers/specs/2026-11-18-registration-steps-design.md`

## Global Constraints

- Do not change payment, sponsorship, promo-code, or team eligibility rules.
- `/onboarding` remains the route used for incomplete profiles.
- Profile edits route through `/profile` and must not use onboarding progress UI.
- Price display must use `currentFee()` so early-bird selection remains server-authoritative.

## Review Focus

- A completed user visiting `/onboarding` can still edit without triggering an incomplete-profile redirect; cover the edit-mode route directly.
- An unpaid but completed user sees Payment—not Profile or Team—as the dashboard’s next action.
- A paid user without a team sees Team as the next action.
- An early-bird deadline exactly at `endsAt` uses the normal price; cover `currentFee(endsAt)`.
- A school-sponsored student sees the discounted current early-bird base fee in the payment step.

---

### Task 1: Model the three-step registration state

**Files:**
- Modify: `src/app/(app)/dashboard/page.tsx`
- Test: `src/lib/config.test.ts` (create if the repository’s test harness supports TypeScript unit tests; otherwise extend the existing pricing/config test runner)

**Interfaces:**
- Consumes: `Profile.onboarded_at`, `Profile.paid_at`, team membership, `currentFee(now?: Date)`.
- Produces: dashboard state where `profileComplete`, `paid`, and `team` drive steps 1–3.

- [ ] **Step 1: Write the failing early-bird boundary test**

Assert that `currentFee(new Date(EARLY_BIRD.endsAt))` returns the regular fee when a test early-bird configuration is active.

- [ ] **Step 2: Run the focused test to verify it fails or expose the needed test seam**

Run the repository’s focused pricing/config test command. Expected: the boundary cannot be asserted with the current hard-coded configuration, establishing the need for an injectable configuration seam.

- [ ] **Step 3: Implement the smallest testable `currentFee` configuration seam**

Keep production defaults unchanged; allow a test-only explicit early-bird value and clock so the deadline boundary is deterministic.

- [ ] **Step 4: Update dashboard progression**

Render Profile, Payment, and Team in that order. Profile links to `/profile`; payment keeps `startCheckout`; team keeps `/teams` and `/people` actions.

- [ ] **Step 5: Run focused tests and commit**

Run the pricing/config test plus lint. Commit with `feat: show profile payment team registration steps`.

### Task 2: Make onboarding profile-only

**Files:**
- Modify: `src/app/onboarding/ProfileForm.tsx`
- Modify: `src/app/actions.ts`
- Test: existing form/component test location or a focused browser-level test if present

**Interfaces:**
- Consumes: `saveProfile` and existing profile fields.
- Produces: a three-section new-user form (You, Picture, About You) that records no team-preference selection.

- [ ] **Step 1: Write the failing test**

Assert that a successful new profile submission redirects to `/dashboard?welcome=1` without requiring a team-choice input.

- [ ] **Step 2: Run it to verify it fails**

Run the focused test. Expected: the current form requires the Team section and validates `placement_pref`.

- [ ] **Step 3: Remove team-choice validation and UI from `ProfileForm`**

Change `STEPS` to `You`, `Picture`, and `About you`; retain existing profile validation and hidden profile fields. Do not overwrite existing team preference on ordinary profile saves.

- [ ] **Step 4: Run focused test and the profile/database suite**

Expected: new signup succeeds without a team choice; existing values remain unchanged for editing users.

- [ ] **Step 5: Commit**

Commit with `feat: make profile completion the first registration step`.

### Task 3: Add dedicated profile settings route and migrate links

**Files:**
- Create: `src/app/(app)/profile/page.tsx`
- Modify: `src/app/onboarding/ProfileForm.tsx`
- Modify: `src/app/(app)/layout.tsx`
- Modify: `src/app/(app)/dashboard/page.tsx`
- Modify: `src/app/(app)/people/[id]/page.tsx`

**Interfaces:**
- Consumes: `requireStudent()`, `schools_for_email`, and `ProfileForm` props.
- Produces: `/profile` settings experience and no completed-user edit link to `/onboarding`.

- [ ] **Step 1: Write the failing route test**

Assert `/profile` loads a completed profile in edit mode and uses settings copy rather than onboarding progress.

- [ ] **Step 2: Run it to verify it fails**

Run the focused route test. Expected: `/profile` does not exist.

- [ ] **Step 3: Create `/profile` and add explicit form mode**

Use a `mode: "onboarding" | "settings"` prop. Settings mode uses a standard app-page container, a “Profile settings” heading, and a dashboard return link; it must not render the step-progress bar.

- [ ] **Step 4: Update all identified profile edit links**

Replace `/onboarding` with `/profile` in the signed-in header, dashboard avatar, and self-profile page. Keep redirect guards pointing incomplete profiles to `/onboarding`.

- [ ] **Step 5: Run route tests, lint, and commit**

Commit with `feat: add dedicated profile settings`.

### Task 4: Verify the complete registration and payment presentation

**Files:**
- Modify: `src/app/(app)/dashboard/page.tsx` only if test findings require it
- Test: existing sponsorship/pricing tests and the relevant dashboard test location

**Interfaces:**
- Consumes: `currentFee`, `priceFor`, sponsorship quote, and payment actions.
- Produces: correct standard, early-bird, and sponsored payment copy.

- [ ] **Step 1: Write the failing presentation test**

Assert an active early-bird quote is labelled as early bird and a sponsored quote computes its discount from the selected early-bird base amount.

- [ ] **Step 2: Run it to verify it fails**

Run the focused test. Expected: either the label is absent or the test exposes existing coverage that already proves the behavior.

- [ ] **Step 3: Implement only the missing payment-copy or quote wiring**

Keep `startCheckout` as the authority; do not duplicate price logic in the browser.

- [ ] **Step 4: Run full verification**

Run `node supabase/tests/sponsorship.test.mjs`, `npm run lint`, `npm run build`, and `git diff --check`.

- [ ] **Step 5: Commit**

Commit with `test: verify registration steps and early bird pricing`.
