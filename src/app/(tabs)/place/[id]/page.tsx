import { Suspense } from "react";
import { PlaceDetail } from "@/components/place/place-detail";
import { Skeleton } from "@/components/ui/skeleton";

// With Cache Components, reading `params` is runtime data and must happen
// inside a Suspense boundary so the static shell around it can prerender.
// Everything after the id comes from the phone's IndexedDB, so the rest of
// the screen is a client component.
export default function Page({ params }: PageProps<"/place/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-56 w-full rounded-none" />}>
      <PlaceContent params={params} />
    </Suspense>
  );
}

async function PlaceContent({ params }: { params: PageProps<"/place/[id]">["params"] }) {
  const { id } = await params;
  return <PlaceDetail id={decodeURIComponent(id)} />;
}
