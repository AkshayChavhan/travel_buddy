import { PageHeader } from "@/components/page-header";
import { AccountPanel } from "@/components/account/account-panel";

export default function AccountPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 pb-6">
      <PageHeader title="Account" subtitle="Your trial, subscription and sign-in." />
      <div className="px-4">
        <AccountPanel />
      </div>
    </main>
  );
}
