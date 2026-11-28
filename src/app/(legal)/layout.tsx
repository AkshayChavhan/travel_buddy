import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// Plain reading pages. Public, as Razorpay's activation requires.
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-4 px-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-10">
      <Link href="/" className="flex h-12 items-center gap-2 text-muted-foreground"><ArrowLeft aria-hidden /> Home</Link>
      <p className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">DRAFT. This text is a placeholder written for the project owner to review (docs/PENDING.md row 5). It is not legal advice.</p>
      <article className="prose prose-sm max-w-none dark:prose-invert [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_p]:my-2 [&_li]:my-1">{children}</article>
    </main>
  );
}
