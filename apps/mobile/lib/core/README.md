# Shared code boundary

Everything in this folder is a **re-export**, not a copy. The real
implementation stays in the audited web app (`src/lib/planner.ts`,
`src/integrations/supabase/types.ts`) — untouched by this milestone — and
these files just point at it:

```ts
// lib/core/planner.ts
export * from "../../../../src/lib/planner";
```

That gives the native app the same tested, DOM-free planner and the same
generated database types as the web app, with **one** source of truth: there
is no second planner implementation to drift out of sync, and
`src/lib/planner.test.ts` already covers everything this file re-exports.

`metro.config.js` widens Metro's `watchFolders` to the whole repo so it can
read across the `apps/mobile` → `src/` boundary; nothing on the web side had
to change.

## Recommended follow-up (not done in this milestone)

Once the native app is further along, extract the real files into a proper
workspace package, e.g. `packages/core`, and turn `src/lib/planner.ts` itself
into the re-export (`export * from "@exampilot/core/planner"`). That's the
architecturally "correct" end state — but it means adding root-level
bun/npm workspaces and touching the web app's build tooling, which is
unnecessary risk for a milestone whose only goal is proving the Expo
foundation. Doing the re-export in this direction first (mobile → web) gets
the same single-source-of-truth guarantee today with zero changes to the
audited web app, and the eventual extraction becomes a pure refactor — the
mobile app's imports (`from "../lib/core/planner"`) won't need to change
when it happens.
