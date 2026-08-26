import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in to ExamPilot — Revision Planner" },
      {
        name: "description",
        content:
          "Sign in to ExamPilot to plan revision sessions around your exam dates, topic confidence and weekly study time.",
      },
      { property: "og:title", content: "Sign in to ExamPilot" },
      {
        property: "og:description",
        content: "Your revision plan, rebuilt around the exams that matter most.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { session, loading } = useAuth();

  useEffect(() => {
    if (!loading && session) navigate({ to: "/today", replace: true });
  }, [loading, session, navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name || email.split("@")[0] },
          },
        });
        if (error) throw error;
        toast.success("Welcome to ExamPilot");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("Google sign-in failed");
      return;
    }
  }

  return (
    <div className="paper-grid flex min-h-screen items-center justify-center bg-paper px-5 py-12 font-sans text-ink">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="label-mono">ExamPilot</span>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {mode === "signup" ? "Start your plan" : "Welcome back"}
          </h1>
          <p className="font-hand mt-1 -rotate-1 text-xl text-success">
            {mode === "signup" ? "One page, every exam." : "Let's pick up where you left off."}
          </p>
        </div>

        <div className="card-paper p-5">
          <form onSubmit={submit} className="space-y-3">
            {mode === "signup" ? (
              <label className="block">
                <span className="label-mono">Name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex"
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-accent"
                />
              </label>
            ) : null}
            <label className="block">
              <span className="label-mono">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@school.edu"
                className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-accent"
              />
            </label>
            <label className="block">
              <span className="label-mono">Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-accent"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-ink px-4 py-2.5 font-mono text-[11px] uppercase tracking-widest text-paper transition-colors hover:bg-accent disabled:opacity-60"
            >
              {mode === "signup" ? "Create account" : "Sign in"}
            </button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            <span className="label-mono">or</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <button
            onClick={google}
            className="w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-line/60"
          >
            Continue with Google
          </button>
        </div>

        <button
          onClick={() => setMode(mode === "signup" ? "signin" : "signup")}
          className="mt-5 w-full text-center text-sm text-soft transition-colors hover:text-ink"
        >
          {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
        </button>
      </div>
    </div>
  );
}
