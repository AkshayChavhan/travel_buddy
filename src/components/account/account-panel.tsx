"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { CreditCard, LogOut } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { forgetEntitlement, refreshEntitlement } from "@/lib/account/entitlement";
import { accountSummary } from "@/lib/account/summary";
import { useEntitlement } from "@/lib/account/use-entitlement";

type SubscribeResult = { subscriptionId: string; keyId: string; mode: "fake" | "test" | "live" };

// Status, subscribe, cancel, sign out. Razorpay Checkout opens in test and
// live modes; fake mode confirms directly so the flow runs with no keys.
export function AccountPanel() {
  const router = useRouter();
  const { entitlement, loaded } = useEntitlement();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [devTools, setDevTools] = useState(false);
  useEffect(() => {
    fetch("/api/dev/billing").then((r) => setDevTools(r.ok)).catch(() => setDevTools(false));
  }, []);

  if (!loaded) return null;
  const s = accountSummary(entitlement);

  const act = async (key: string, fn: () => Promise<void>) => {
    setProblem(null);
    setBusy(key);
    try {
      await fn();
      await refreshEntitlement(db);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const subscribe = () =>
    act("subscribe", async () => {
      const r = await fetch("/api/billing/subscribe", { method: "POST" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({ error: "Could not start" }))).error);
      const sub = (await r.json()) as SubscribeResult;
      const payload = sub.mode === "fake" ? { razorpay_payment_id: "pay_fake", razorpay_subscription_id: sub.subscriptionId, razorpay_signature: "fake" } : await openCheckout(sub, entitlement.kind === "ok" ? entitlement.email : null);
      const c = await fetch("/api/billing/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!c.ok) throw new Error("Payment could not be confirmed");
    });

  const cancel = () =>
    act("cancel", async () => {
      if (!confirm("Cancel at the end of the paid period?")) return;
      const r = await fetch("/api/billing/cancel", { method: "POST" });
      if (!r.ok) throw new Error("Could not cancel");
    });

  const simulate = (event: string, daysAhead?: number) =>
    act(event, async () => {
      const r = await fetch("/api/dev/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, daysAhead }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({ error: "Simulation failed" }))).error);
    });

  const logOut = async () => {
    await forgetEntitlement(db);
    await signOut({ redirectTo: "/" });
  };

  if (entitlement.kind === "anonymous") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{s.headline}</CardTitle>
          <CardDescription>{s.detail}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/login?next=/account" className={buttonVariants({ size: "lg" })}>Sign in</Link>
        </CardContent>
      </Card>
    );
  }

  const showSubscribe = s.action === "subscribe" || (entitlement.kind === "ok" && entitlement.status === "past_due");
  const canCancel = entitlement.kind === "ok" && entitlement.status === "active" && !entitlement.cancelAtPeriodEnd;
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{s.headline}</CardTitle>
          <CardDescription>{s.detail}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Signed in as {entitlement.email ?? entitlement.userId}</p>
          {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
          {showSubscribe ? (
            <Button size="xl" onClick={() => void subscribe()} disabled={busy !== null}>
              <CreditCard aria-hidden /> {busy === "subscribe" ? "Working…" : "Subscribe · ₹50 a month"}
            </Button>
          ) : null}
          {canCancel ? (
            <Button variant="outline" size="lg" onClick={() => void cancel()} disabled={busy !== null}>Cancel at period end</Button>
          ) : null}
          <Button variant="ghost" size="lg" onClick={() => void logOut()}>
            <LogOut aria-hidden /> Sign out
          </Button>
        </CardContent>
      </Card>
      {devTools ? (
        <Card>
          <CardHeader>
            <CardTitle>Test controls</CardTitle>
            <CardDescription>Development only: feed Razorpay-shaped events to this account.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => void simulate("charged", 30)} disabled={busy !== null}>Simulate charge</Button>
            <Button size="sm" variant="secondary" onClick={() => void simulate("halted", -1)} disabled={busy !== null}>Simulate failed charge</Button>
            <Button size="sm" variant="secondary" onClick={() => void simulate("expired", -10)} disabled={busy !== null}>Simulate expiry</Button>
          </CardContent>
        </Card>
      ) : null}
      <p className="text-xs text-muted-foreground">
        <Link href="/terms" className="underline">Terms</Link> · <Link href="/privacy" className="underline">Privacy</Link> · <Link href="/refunds" className="underline">Refunds</Link>
      </p>
      <span hidden>{router ? "" : ""}</span>
    </div>
  );
}

type CheckoutPayload = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };

// Razorpay Checkout (test and live keys). Loaded on demand; resolves with the
// success payload the confirm route verifies, rejects when dismissed.
async function openCheckout(sub: SubscribeResult, email: string | null): Promise<CheckoutPayload> {
  await loadScript("https://checkout.razorpay.com/v1/checkout.js");
  type Rzp = new (o: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: unknown) => void) => void };
  const Razorpay = (window as unknown as { Razorpay: Rzp }).Razorpay;
  return new Promise((resolve, reject) => {
    const rzp = new Razorpay({
      key: sub.keyId,
      subscription_id: sub.subscriptionId,
      name: "Travel Buddy",
      description: "₹50 a month, cancel any time",
      prefill: email ? { email } : undefined,
      handler: (r: CheckoutPayload) => resolve(r),
      modal: { ondismiss: () => reject(new Error("Payment window closed")) },
    });
    rzp.on("payment.failed", () => reject(new Error("Payment failed")));
    rzp.open();
  });
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load the payment window"));
    document.head.appendChild(s);
  });
}
