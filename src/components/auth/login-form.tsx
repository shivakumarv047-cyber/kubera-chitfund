"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Lock, Mail, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { loginSchema } from "@/lib/validation/schemas";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    if (!configured) {
      setServerError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email.trim(),
      password: values.password,
    });

    if (error || !data.user) {
      setServerError(error?.message ?? "Invalid email or password.");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active, full_name")
      .eq("id", data.user.id)
      .single();

    if (profile && !profile.is_active) {
      await supabase.auth.signOut();
      setServerError("Your account has been deactivated. Contact the owner.");
      return;
    }

    toast.success(`Welcome back, ${profile?.full_name || "Member"}!`);
    const next = searchParams.get("next");
    if (profile?.role === "member") {
      router.push(next?.startsWith("/portal") ? next : "/portal");
    } else {
      router.push(next && !next.startsWith("/login") ? next : "/");
    }
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {!configured && (
        <div className="rounded-xl border border-gold/50 bg-[#FDEAB8]/60 dark:bg-[#3A2B05]/60 p-3 text-xs text-foreground space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 text-navy dark:text-gold shrink-0" />
            Supabase Keys Needed
          </div>
          <p className="text-muted-foreground leading-relaxed">
            Copy <code className="font-mono">.env.example</code> to{" "}
            <code className="font-mono">.env.local</code>, add your Supabase URL &amp; keys, and run{" "}
            <code className="font-mono">supabase/migrations/0001_initial_schema.sql</code>.
          </p>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-coral/40 bg-[#FDECE9] dark:bg-[#3B1712] p-3 text-xs font-medium text-[#A62D1B] dark:text-[#FF9585] flex items-start gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="email">Email Address</Label>
        <div className="relative">
          <Mail className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            id="email"
            type="email"
            placeholder="name@kuberachits.com"
            autoComplete="email"
            className="pl-9"
            {...register("email")}
          />
        </div>
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            autoComplete="current-password"
            className="pl-9"
            {...register("password")}
          />
        </div>
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>

      <Button type="submit" variant="gold" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Signing in...
          </>
        ) : (
          "Sign in to Treasury"
        )}
      </Button>
    </form>
  );
}
