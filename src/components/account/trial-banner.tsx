"use client";

import Link from "next/link";
import { AlertTriangle, Info, Lock } from "lucide-react";
import { accountSummary } from "@/lib/account/summary";
import { useEntitlement } from "@/lib/account/use-entitlement";

// Home: one line about the account when something needs attention, else nothing.
export function TrialBanner() {
  const { entitlement, loaded } = useEntitlement();
  if (!loaded) return null;
  const s = accountSummary(entitlement);
  if (!s.banner) return null;
  const href = s.action === "signin" ? "/login" : "/account";
  const Icon = s.tone === "danger" ? Lock : s.tone === "warn" ? AlertTriangle : Info;
  const colour = s.tone === "danger" ? "bg-destructive/10 text-destructive" : s.tone === "warn" ? "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200" : "bg-secondary text-secondary-foreground";
  return (
    <Link href={href} className={`mx-4 flex items-start gap-3 rounded-lg px-4 py-3 ${colour}`} role="status">
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <span className="flex flex-col">
        <span className="font-medium">{s.headline}</span>
        <span className="text-sm opacity-90">{s.detail}</span>
      </span>
    </Link>
  );
}
