# ExamPilot — mobile (Expo)

Native iOS/Android client, built with Expo + Expo Router + TypeScript. Same
Supabase project as the web app (`../../src`) — no separate backend.

This is **Milestone 1**: Expo foundation, navigation, Supabase auth, and a
proof of database connectivity. Screens beyond that are placeholders on
purpose — see the root of the repo's audit/milestone history for scope.

## Setup

```sh
cd apps/mobile
cp .env.example .env
# Fill in .env with the SAME project the web app uses — copy the values from
# ../../.env (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY) or the
# Supabase dashboard. Only the public URL + publishable/anon key ever belong
# here; never the service-role key.
bun install
bunx expo start
```

Scan the QR code with **Expo Go** (App Store / Play Store) on your phone,
on the same Wi-Fi network as your computer. No simulator required.

If your phone can't reach your computer directly, run `bunx expo start --tunnel`
instead.

## Scripts

```sh
bun run lint          # eslint (eslint-config-expo)
npx tsc --noEmit       # typecheck
npx expo export --platform ios --output-dir /tmp/out   # full bundle build, no device needed
```

## Structure

```text
apps/mobile/
  app/                     # expo-router routes (file-based)
    (auth)/                  # login, signup — shown when logged out
    (app)/                   # tabs + settings — shown when logged in
  components/               # shared UI primitives (Button, TextField, Screen, ...)
  lib/
    supabase.ts               # RN Supabase client (AsyncStorage session storage)
    auth/AuthProvider.tsx      # session state + sign in/up/out
    query-client.ts            # TanStack Query client
    queries/                   # one hook per read, no Supabase calls in components
    core/                      # re-exports of the web app's planner + DB types
    theme.ts                    # ExamPilot colour palette (converted from src/styles.css)
  metro.config.js            # monorepo watchFolders — lets Metro read across into ../../src
```

See `lib/core/README.md` for exactly how planner/database-type sharing works
and the recommended follow-up (`packages/core`).
