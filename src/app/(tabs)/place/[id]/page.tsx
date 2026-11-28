import { Suspense } from "react";
import { PlaceRoute } from "@/components/place/place-route";
import { Skeleton } from "@/components/ui/skeleton";

// The id is read from the URL on the client (useParams), not from the server's
// `params`, so nothing on this page needs the server once the shell is loaded.
// A page visited online reloads offline from the worker's page cache; a never
// visited id still needs the route's RSC payload from the network (topic 12
// on the task board). With Cache Components, URL data sits inside Suspense.
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-56 w-full rounded-none" />}>
      <PlaceRoute />
    </Suspense>
  );
}
