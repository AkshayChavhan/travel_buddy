import { Suspense } from "react";
import { BottomNav } from "@/components/bottom-nav";

// Every screen in the (tabs) group gets the bottom tab bar and leaves room
// for it. Fullscreen screens (guide, login, locked) live outside the group.
export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))]">{children}</div>
      {/* usePathname is URL data; with Cache Components it must sit inside Suspense. */}
      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
