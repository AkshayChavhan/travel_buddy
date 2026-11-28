import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { PackList } from "@/components/download/pack-list";
import { SavedCard } from "@/components/place/saved-card";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col gap-4">
      <PageHeader title="Travel Buddy" subtitle="Your offline guide to what is famous around you." />
      <div className="px-4">
        {/* Base UI buttons take a `render` element instead of Radix's asChild. */}
        <Button render={<Link href="/guide" />} size="xl" className="w-full">
          <Compass aria-hidden /> Start guide
        </Button>
      </div>
      <div className="grid gap-3 px-4">
        <Card>
          <CardHeader>
            <CardTitle>Downloaded packs</CardTitle>
            <CardDescription>Everything saved on this phone for offline use.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <PackList compact />
            <Button render={<Link href="/download" />} variant="outline" size="lg">
              Download more
            </Button>
          </CardContent>
        </Card>
        <SavedCard />
        <Card>
          <CardHeader>
            <CardTitle>Last trip</CardTitle>
            <CardDescription>Your trips will appear here once the guide has run.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    </main>
  );
}
