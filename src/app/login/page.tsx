"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiError, apiFetch } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await apiFetch<{ role: string }>("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (res.ok && res.data) {
      router.replace(res.data.role === "admin" ? "/admin" : "/dashboard");
      router.refresh();
    } else {
      setError(apiError(res, "Login failed"));
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden p-4">
      {/* Decorative background */}
      <div className="from-primary/10 via-background to-background absolute inset-0 -z-10 bg-gradient-to-br" />
      <div className="bg-primary/20 absolute -top-24 -left-24 -z-10 size-72 rounded-full blur-3xl" />
      <div className="bg-primary/10 absolute -right-24 -bottom-24 -z-10 size-72 rounded-full blur-3xl" />

      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="brand-gradient mb-3 flex size-12 items-center justify-center rounded-2xl text-white shadow-lg ring-1 ring-white/30">
            <CalendarCheck className="size-7" />
          </span>
          <h1 className="text-xl font-semibold tracking-tight">
            JRS Innovation Task Planner
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Sign in to manage your daily tasks
          </p>
        </div>

        <div className="glass-card rounded-2xl p-6">
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  suppressHydrationWarning
                  onClick={() => setShow((s) => !s)}
                  className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-10 items-center justify-center"
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-destructive text-sm" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? "Signing in…" : "Sign In"}
            </Button>
          </form>
        </div>

        <p className="text-muted-foreground mt-6 text-center text-xs">
          JRS Innovation LLC · Task Planner
        </p>
      </div>
    </div>
  );
}
