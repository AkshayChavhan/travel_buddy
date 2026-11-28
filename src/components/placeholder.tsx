import { PageHeader } from "@/components/page-header";

// Stand-in for screens that later topics build. Says which topic fills it so
// anyone reading the app at this stage knows it is intentional.
export function Placeholder({ title, topic, note }: { title: string; topic: string; note: string }) {
  return (
    <main className="flex flex-1 flex-col">
      <PageHeader title={title} subtitle={note} />
      <p className="px-4 text-sm text-muted-foreground">Built in topic {topic}.</p>
    </main>
  );
}
