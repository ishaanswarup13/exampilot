import { QueryClient } from "@tanstack/react-query";

// One client for the whole app, created once at module scope (not per
// render) — same approach as the web app's __root.tsx.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});
