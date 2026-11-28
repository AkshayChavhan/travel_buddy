"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { canUseGuide } from "./entitlement";
import { useEntitlement } from "./use-entitlement";

// The two gated actions (PLAN 6A.1): starting a guide, downloading a pack.
// Everything else stays open, including reading downloaded packs.
export function useGate() {
  const router = useRouter();
  const { entitlement, loaded } = useEntitlement();
  const require = useCallback(
    (next: string): boolean => {
      if (canUseGuide(entitlement)) return true;
      if (entitlement.kind === "anonymous") router.push(`/login?next=${encodeURIComponent(next)}`);
      else router.push("/locked");
      return false;
    },
    [entitlement, router],
  );
  return { require, entitlement, loaded };
}
