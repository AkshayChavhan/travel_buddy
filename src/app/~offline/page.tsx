import Link from "next/link";
import { WifiOff } from "lucide-react";

// Served by the service worker when a page is requested that was never cached
// and the network is down. Downloaded packs are unaffected; this only appears
// for screens the user has not opened before.
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
      <WifiOff className="size-12 text-muted-foreground" aria-hidden />
      <h1 className="text-2xl font-semibold">You are offline</h1>
      <p className="max-w-sm text-muted-foreground">
        This screen has not been saved on your phone yet. Your downloaded packs and the guide still work from
        the Home screen.
      </p>
      <Link href="/" className="rounded-lg bg-primary px-6 py-3 text-lg font-medium text-primary-foreground">
        Go to Home
      </Link>
    </main>
  );
}
