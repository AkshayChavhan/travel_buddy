import { Suspense } from "react";
import { Placeholder } from "@/components/placeholder";

// With Cache Components, reading `params` is runtime data and must happen
// inside a Suspense boundary so the static shell around it can prerender.
export default function Page({ params }: PageProps<"/place/[id]">) {
  return (
    <Suspense fallback={<Placeholder title="Place" topic="08_nearby_cluster_detail" note="Loading…" />}>
      <PlaceContent params={params} />
    </Suspense>
  );
}

async function PlaceContent({ params }: { params: PageProps<"/place/[id]">["params"] }) {
  const { id } = await params;
  return (
    <Placeholder
      title={`Place ${id}`}
      topic="08_nearby_cluster_detail"
      note="Photos, famous for, facts, practical info and the full narration."
    />
  );
}
