"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mountain, Mail } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Mode = "sign-in" | "sign-up";

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmPending, setConfirmPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === "sign-in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (error) { setError(error.message); return; }
      window.location.href = "/hikes";
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      setLoading(false);
      if (error) { setError(error.message); return; }
      if (data.session) {
        window.location.href = "/hikes";
      } else {
        setConfirmPending(true);
      }
    }
  };

  if (confirmPending) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-background flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-5">
            <Mail className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-xl font-display text-foreground mb-2">Check your inbox</h1>
          <p className="text-sm text-muted-foreground">
            We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>.
            Click it to activate your account and you'll be signed in automatically.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-background flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Mountain className="h-7 w-7 text-primary" />
            <span className="font-display text-2xl text-foreground">AI Hike Planner</span>
          </div>
          <h1 className="text-xl font-display text-foreground">
            {mode === "sign-in" ? "Welcome back" : "Create an account"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {mode === "sign-in"
              ? "Sign in to access your saved hikes"
              : "Start planning and saving your hikes"}
          </p>
        </div>

        <div className="bg-card rounded-2xl shadow-card p-8">
          {/* Mode toggle */}
          <div className="flex rounded-lg bg-muted p-1 mb-6">
            <button
              onClick={() => { setMode("sign-in"); setError(null); }}
              className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${
                mode === "sign-in"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Sign in
            </button>
            <button
              onClick={() => { setMode("sign-up"); setError(null); }}
              className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${
                mode === "sign-up"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Sign up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium text-foreground">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium text-foreground">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}

            <Button type="submit" size="lg" className="w-full mt-2" disabled={loading}>
              {loading
                ? "Please wait…"
                : mode === "sign-in"
                  ? "Sign in"
                  : "Create account"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}