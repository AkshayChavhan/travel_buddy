import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Compass } from "lucide-react";
import { LoginForm } from "@/components/account/login-form";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/server/auth";
import { googleEnabled } from "@/server/auth/config";
import { devLinksEnabled } from "@/server/auth/dev-links";
import { getDb } from "@/server/db";
import { getUser } from "@/server/entitlement/repo";

// Fullscreen, outside the tab bar. The session and the search params are
// request data, so they are read inside Suspense (Cache Components).
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-dvh flex-col gap-6 px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-8">
      <Link href="/" className="flex h-12 items-center gap-2 text-muted-foreground">
        <ArrowLeft aria-hidden /> Home
      </Link>
      <div className="flex flex-col items-center gap-3 text-center">
        <Compass className="size-14 text-primary" aria-hidden />
        <h1 className="text-3xl font-semibold">Try free for 10 days</h1>
        <p className="max-w-sm text-balance text-muted-foreground">Sign in to download places for your trip. Nothing to pay until the trial ends.</p>
      </div>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginGate({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : undefined);
  // Signed in, and the account still exists: sessions are JWT cookies, so a
  // deleted account (or a reset dev database) leaves a valid cookie behind;
  // bouncing that phone back to `next` would loop with the gate forever.
  const session = await auth();
  if (session?.user?.id && (await getUser(await getDb(), session.user.id))) redirect(next);
  const error = typeof params.error === "string" ? params.error : undefined;
  return <LoginForm google={googleEnabled()} devLinks={devLinksEnabled()} next={next} error={error} />;
}

// Only same-site paths: an open redirect would let a phishing link bounce
// through our sign-in.
function safeNext(next?: string): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
