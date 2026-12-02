# Registration Steps Design

## Intent

Make a new participant's path easy to understand: complete a profile, pay for registration, then find or create a team. Profile maintenance must feel like account settings rather than restarting registration.

## Goals

- New registrations see three steps in this order: **Profile**, **Payment**, **Team**.
- The profile step contains the existing You, Picture, and About You content; team-preference selection moves out of it.
- A completed profile routes to the dashboard, where payment is the next required action.
- After payment, the dashboard directs students to team discovery and creation.
- `/profile` provides a dedicated edit page, and all profile-edit links use it.
- `/onboarding` remains the protected entry point for incomplete profiles.

## Non-goals

- Do not change payment, sponsorship, promo-code, or team eligibility rules.
- Do not migrate existing participant data.
- Do not add an organizer-controlled early-bird UI in this change.

## Approaches considered

1. Keep one onboarding form and merely relabel its fourth step. Rejected because payment cannot happen inside the existing server action and profile editing still resembles onboarding.
2. Split profile completion, payment, and team selection into separate pages. Chosen: it matches the requested sequence, preserves existing checkout protections, and makes profile settings a clean separate route.
3. Build a new state-machine schema. Rejected because `onboarded_at`, `paid_at`, and team membership already define the needed progression.

## Design

- `ProfileForm` has three internal sections: You, Picture, and About You. New users complete it at `/onboarding`; successful submission redirects to `/dashboard?welcome=1`.
- The dashboard checklist adds Profile as step 1, shifts Payment to step 2, and shifts Team to step 3. Team lock-in remains a post-team status, not a registration step.
- `/profile` reuses `ProfileForm` in edit mode, but with settings-oriented page copy and an explicit return to the dashboard. It does not show onboarding progress as unfinished registration.
- Existing `/onboarding` edit links are replaced with `/profile`; incomplete profiles still redirect to `/onboarding` through `requireStudent`.

## Early-bird pricing process

- The existing `EARLY_BIRD` configuration is the single source of truth. It is disabled when `null`.
- To enable it, set `feeCents`, an explicit timezone-aware `endsAt`, and the display `label` in `src/lib/config.ts`.
- `currentFee()` selects the early-bird base fee before the deadline; the regular fee applies at and after `endsAt`.
- Checkout applies school sponsorship to that selected base price, records the resulting amounts in payment metadata, and labels the Stripe product as early bird. Stripe promo codes may apply independently after that.
- The payment-step UI must show the selected current price and clearly identify when the early-bird price is active.
