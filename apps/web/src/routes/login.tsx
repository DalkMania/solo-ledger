import type { SubmitEvent } from "react";

import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Image } from "@unpic/react";
import { Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp } from "@/lib/auth-client";
import { getAuthSetupStatus } from "@/lib/session";

export const Route = createFileRoute("/login")({
  loader: () => getAuthSetupStatus(),
  head: () => ({
    meta: [
      { title: "Sign In | SoloLedger" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { initialized } = Route.useLoaderData();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (mode === "signin") {
        const { error } = await signIn.email({ email, password });
        if (error) {
          toast.error(error.message ?? "Invalid email or password");
          return;
        }
        toast.success("Welcome back");
      }
      else {
        const { error } = await signUp.email({ name, email, password });
        if (error) {
          toast.error(error.message ?? "Unable to create owner account");
          return;
        }
        toast.success("Owner account created");
      }

      await router.invalidate();
      await router.navigate({ to: "/" });
    }
    finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:px-10 md:py-5">
        <div className="flex justify-center items-center gap-2 lg:justify-start">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Niklas Dahlqvist"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete={mode === "signin"
                    ? "current-password"
                    : "new-password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                <Lock className="mr-1.5 h-3.5 w-3.5" />
                {submitting
                  ? "Please wait..."
                  : mode === "signin"
                    ? "Sign In"
                    : "Create Owner Account"}
              </Button>
            </form>
            {!initialized && (
              <div className="border-t pt-4 text-center">
                <button
                  type="button"
                  onClick={() => setMode(mode === "signin"
                    ? "signup"
                    : "signin")}
                  className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  {mode === "signin"
                    ? "First time here? Initialize owner account"
                    : "Already initialized? Sign in"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block after:absolute after:inset-0 after:bg-linear-to-t after:from-black/80 after:via-black/65">
        <Image
          src="./markus-spiske-DsEo4VMaktU-unsplash.jpg"
          layout="fullWidth"
          alt="Photo by https://unsplash.com/@markusspiske"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
    </div>
  );
}
