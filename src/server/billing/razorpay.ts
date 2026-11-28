import { billingMode, PLAN_AMOUNT_PAISE, PLAN_DESCRIPTION, PLAN_NAME, razorpayKeyId, razorpayKeySecret } from "./config";

// The slice of Razorpay's API the app uses, and a fake with the same shape.

export type RzpSubscription = {
  id: string;
  plan_id: string;
  status: string; // created | authenticated | active | pending | halted | cancelled | completed | expired
  current_start: number | null; // unix seconds
  current_end: number | null;
  short_url?: string;
  notes?: Record<string, string>;
};

export interface RazorpayLike {
  createPlan(): Promise<{ id: string }>;
  createSubscription(planId: string, notes: Record<string, string>): Promise<RzpSubscription>;
  fetchSubscription(id: string): Promise<RzpSubscription>;
  cancelSubscription(id: string, atCycleEnd: boolean): Promise<RzpSubscription>;
}

export class RazorpayClient implements RazorpayLike {
  constructor(
    private readonly keyId = razorpayKeyId(),
    private readonly keySecret = razorpayKeySecret(),
    private readonly fetchFn: typeof fetch = fetch,
    private readonly base = "https://api.razorpay.com/v1",
  ) {}

  private async call<T>(path: string, body?: unknown): Promise<T> {
    const res = await this.fetchFn(`${this.base}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Razorpay ${path} failed (${res.status}): ${text.slice(0, 200)}`);
    }
    return (await res.json()) as T;
  }

  createPlan() {
    return this.call<{ id: string }>("/plans", {
      period: "monthly",
      interval: 1,
      item: { name: PLAN_NAME, amount: PLAN_AMOUNT_PAISE, currency: "INR", description: PLAN_DESCRIPTION },
    });
  }

  createSubscription(planId: string, notes: Record<string, string>) {
    // total_count is required; 120 months is Razorpay's idiom for "until cancelled".
    return this.call<RzpSubscription>("/subscriptions", { plan_id: planId, total_count: 120, quantity: 1, customer_notify: 1, notes });
  }

  fetchSubscription(id: string) {
    return this.call<RzpSubscription>(`/subscriptions/${id}`);
  }

  cancelSubscription(id: string, atCycleEnd: boolean) {
    return this.call<RzpSubscription>(`/subscriptions/${id}/cancel`, { cancel_at_cycle_end: atCycleEnd ? 1 : 0 });
  }
}

/** No account yet: the same calls, answered from memory. Ids say so. */
export class FakeRazorpay implements RazorpayLike {
  private subs = new Map<string, RzpSubscription>();
  private n = 0;
  async createPlan() {
    return { id: "plan_fake_monthly50" };
  }
  async createSubscription(planId: string, notes: Record<string, string>) {
    const sub: RzpSubscription = { id: `sub_fake_${++this.n}_${Date.now().toString(36)}`, plan_id: planId, status: "created", current_start: null, current_end: null, notes };
    this.subs.set(sub.id, sub);
    return sub;
  }
  async fetchSubscription(id: string) {
    const s = this.subs.get(id);
    if (!s) throw new Error(`Fake Razorpay: unknown subscription ${id}`);
    return s;
  }
  async cancelSubscription(id: string, atCycleEnd: boolean) {
    const s = await this.fetchSubscription(id);
    s.status = atCycleEnd ? s.status : "cancelled";
    return s;
  }
}

let fake: FakeRazorpay | null = null;
export function getRazorpay(): RazorpayLike {
  if (billingMode() === "fake") return (fake ??= new FakeRazorpay());
  return new RazorpayClient();
}
