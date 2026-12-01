# Mobile map exit repair (2026-11-18)

## Cause and reproduction

Open a connection group, leave for Home, then reopen Issue Map without a query
string. The route restores the last group from sessionStorage. Clicking Back to
the whole picture removes the query string, but the original restore destination
remained in component state. Navigate immediately restored the closed group.
This was reproduced on the public site at a 390 x 844 browser viewport. It is a
route-state bug, not a mobile-only SVG or server failure.

## Scoped fix

Consume the initial restore destination when its nonempty URL is reached. Later
empty URLs deliberately mean the default map. Preserve initial position restore,
explicit deep links, map filters, focus return, and the existing replace-history
policy. No graph algorithms, backend, collection, data, or Q settings change.

## Verification

- Four regression tests cover restored-group close/reopen/remount, Escape,
  switching a restored view to default, and preserving explicit view filters.
- Before the fix: three added regressions fail, eleven state tests pass.
- After the fix: all 740 map tests and all 1,805 frontend tests pass.
- Changed-file ESLint, TypeScript build, and production Vite build pass.
- Local 390 x 844 UI: open group, Home, reopen remembered group, then Back to
  the whole picture returns to the empty-query overview, with no reopening.
- Browser viewport checks are not physical iOS/Android device testing.

## Release boundary

Built on frontend commit eb0e0da4fae7996fc031c7a8df59efd139a1b1c8, preserving
the November 17 history and published-view changes. Only a static frontend
release is intended. Existing backend 6442ee44d5a64c6f61beaf12f8d826cce12661b3
must remain unchanged. The shared backend worktree is unrelated dirty WIP and
must not be deployed wholesale. See the private handoff for release receipts.
