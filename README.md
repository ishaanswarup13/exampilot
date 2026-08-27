# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

This project is managed with [Bun](https://bun.sh) (see `bun.lock` / `bunfig.toml`).

```sh
git clone <this-repository-url>
cd <repository-name>
cp .env.example .env   # fill in your Supabase project's URL and publishable key
bun install
bun run dev
```

Other scripts:

```sh
bun run build      # production build
bun run lint        # eslint
bun run test         # planner unit tests (vitest)
npx tsc --noEmit    # typecheck
```

`SUPABASE_SERVICE_ROLE_KEY` (server-only, never `VITE_`-prefixed) is only needed
if you use the admin client in `src/integrations/supabase/client.server.ts`; it
must never be committed or added to `.env` with a real value in a shared repo.

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## Repository layout

This is a monorepo: the web app above lives at the repo root (`src/`,
`supabase/`), and a native Expo app lives separately in
[`apps/mobile`](apps/mobile/README.md) — its own `package.json`,
`node_modules`, lint config and env vars, so working on one never touches the
other. They share the audited planner and database types via re-export (see
`apps/mobile/lib/core/README.md`) rather than maintaining two copies.
