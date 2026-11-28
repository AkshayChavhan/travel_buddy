"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { accountSummary } from "@/lib/account/summary";
import { useEntitlement } from "@/lib/account/use-entitlement";

// Where a gate sends a signed-in phone whose entitlement ran out.
export default function LockedPage() {
  const { entitlement, loaded } = useEntitlement();
  const s = loaded ? accountSummary(entitlement) : null;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <Lock className="size-14 text-muted-foreground" aria-hidden />
      <h1 className="text-3xl font-semibold">{s?.headline ?? "Locked"}</h1>
      <p className="max-w-sm text-balance text-muted-foreground">{s?.detail ?? ""}</p>
      <p className="max-w-sm text-balance text-sm text-muted-foreground">
        Downloaded packs, the map and place pages still work. Starting the guide and new downloads need an active plan.
      </p>
      <Link href="/account" className={buttonVariants({ size: "xl", className: "w-full max-w-sm" })}>Go to Account</Link>
      <Link href="/" className={buttonVariants({ variant: "ghost", size: "lg" })}>Home</Link>
    </main>
  );
}
