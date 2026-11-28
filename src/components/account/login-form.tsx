"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Two ways in, no password. Google only when the server has its keys; the
// email path stays on this page and flips to "check your email".
export function LoginForm({ google, devLinks, next, error }: { google: boolean; devLinks: boolean; next: string; error?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "opening">("idle");
  const [problem, setProblem] = useState<string | null>(error ? friendlyError(error) : null);

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    setState("sending");
    const res = await signIn("email", { email, redirect: false, redirectTo: next });
    if (res?.error) {
      setProblem(friendlyError(res.error));
      setState("idle");
    } else {
      setState("sent");
    }
  };

  // Development without an email key: the server kept the link; fetch and follow it.
  const openDevLink = async () => {
    setState("opening");
    const r = await fetch(`/api/dev/magic-link?email=${encodeURIComponent(email)}`);
    if (!r.ok) {
      setProblem("No link was recorded for that address. Send it again.");
      setState("sent");
      return;
    }
    const { url } = (await r.json()) as { url: string };
    window.location.assign(url);
  };

  if (state === "sent" || state === "opening") {
    return (
      <div className="flex flex-col gap-4" aria-live="polite">
        <h2 className="text-2xl font-semibold">Check your email</h2>
        <p className="text-muted-foreground">
          We sent a sign-in link to <span className="font-medium text-foreground">{email}</span>. Tap it on this phone; it works once and expires in a day.
        </p>
        {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
        {devLinks ? (
          <Button size="lg" onClick={() => void openDevLink()} disabled={state === "opening"}>
            {state === "opening" ? "Opening…" : "Open the link here (dev)"}
          </Button>
        ) : null}
        <Button variant="ghost" size="lg" onClick={() => setState("idle")}>Use another address</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {problem ? <p role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-destructive" title={error}>{problem}</p> : null}
      {google ? (
        <Button size="xl" variant="outline" className="w-full" onClick={() => void signIn("google", { redirectTo: next })}>
          <GoogleMark /> Continue with Google
        </Button>
      ) : null}
      <form onSubmit={(e) => void sendLink(e)} className="flex flex-col gap-3">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" inputMode="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 text-base" />
        <Button type="submit" size="xl" className="w-full" disabled={state === "sending"}>
          <Mail aria-hidden /> {state === "sending" ? "Sending…" : "Send me a sign-in link"}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        No password. Free for 10 days, then ₹50 a month, cancel any time.
      </p>
      <Link href="/guide" className="text-center text-sm underline underline-offset-4">
        Try the demo drive without an account
      </Link>
    </div>
  );
}

function friendlyError(code: string): string {
  switch (code) {
    case "Verification":
      return "That link has expired or was already used. Send a new one.";
    case "OAuthAccountNotLinked":
      return "This email already signed in another way. Use the method you used before.";
    case "AccessDenied":
      return "Sign-in was refused.";
    default:
      return "Sign-in did not work. Try again.";
  }
}

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" />
    </svg>
  );
}
