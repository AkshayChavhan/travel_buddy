"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Download, Home, Map, MapPin, Settings } from "lucide-react";
import { cn } from "cn";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/download", label: "Download", icon: Download },
  { href: "/nearby", label: "Nearby", icon: MapPin },
  { href: "/map", label: "Map", icon: Map },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                // 72px tall rows: thumb-sized targets, per PLAN 7 (large touch targets).
                className={cn(
                  "flex h-18 flex-col items-center justify-center gap-1 text-xs font-medium",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <Icon className="size-6" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
