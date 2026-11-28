import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { createTestDb } from "@/server/db";
import { accounts, sessions, users, verificationTokens } from "@/server/db/schema";
import { rememberDevLink, takeDevLink } from "@/server/auth/dev-links";
import { magicText, sendMagicLink } from "@/server/auth/send-email";

// The Auth.js adapter against our tables on an in-memory Postgres: the same
// calls a magic-link sign-in and a Google sign-in make.
describe("auth adapter on our tables", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  let adapter: ReturnType<typeof DrizzleAdapter>;
  beforeAll(async () => {
    db = await createTestDb();
    adapter = DrizzleAdapter(db, { usersTable: users, accountsTable: accounts, sessionsTable: sessions, verificationTokensTable: verificationTokens });
  }, 30_000);
  afterAll(() => db.$client.close());

  it("creates a user with a generated id and a trial start, and finds it by email", async () => {
    const u = await adapter.createUser!({ id: "ignored?", email: "a@example.com", emailVerified: null, name: null, image: null } as never);
    expect(u.id).toMatch(/[0-9a-f-]{36}/);
    const row = await db.select().from(users);
    expect(row[0].createdAt).toBeInstanceOf(Date);
    expect(Date.now() - row[0].createdAt.getTime()).toBeLessThan(10_000);
    expect((await adapter.getUserByEmail!("a@example.com"))?.id).toBe(u.id);
    expect(await adapter.getUserByEmail!("nobody@example.com")).toBeNull();
  });

  it("verification tokens work once", async () => {
    const expires = new Date(Date.now() + 60_000);
    await adapter.createVerificationToken!({ identifier: "a@example.com", token: "hashed", expires });
    const used = await adapter.useVerificationToken!({ identifier: "a@example.com", token: "hashed" });
    expect(used?.identifier).toBe("a@example.com");
    expect(await adapter.useVerificationToken!({ identifier: "a@example.com", token: "hashed" })).toBeNull();
  });

  it("links an OAuth account and finds the user through it", async () => {
    const u = (await adapter.getUserByEmail!("a@example.com"))!;
    await adapter.linkAccount!({ userId: u.id, type: "oauth", provider: "google", providerAccountId: "g-123" } as never);
    expect((await adapter.getUserByAccount!({ provider: "google", providerAccountId: "g-123" }))?.id).toBe(u.id);
  });
});

describe("magic link delivery", () => {
  it("without a key the link goes to the dev store and is handed out once", async () => {
    delete process.env.AUTH_RESEND_KEY;
    await sendMagicLink({ to: "Dev@Example.com", url: "http://localhost:3000/api/auth/callback/email?token=x", host: "localhost:3000" });
    expect(takeDevLink("dev@example.com")).toContain("token=x");
    expect(takeDevLink("dev@example.com")).toBeNull();
  });
  it("with a key it posts to Resend and surfaces failures", async () => {
    process.env.AUTH_RESEND_KEY = "re_test";
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const ok = (async (url: string, init?: RequestInit) => { calls.push({ url, init }); return new Response("{}", { status: 200 }); }) as unknown as typeof fetch;
    await sendMagicLink({ to: "a@example.com", url: "http://h/x", host: "h" }, ok);
    expect(calls[0].url).toBe("https://api.resend.com/emails");
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    const body = JSON.parse(String(calls[0].init?.body)) as { to: string; text: string };
    expect(body.to).toBe("a@example.com");
    expect(body.text).toBe(magicText({ to: "a@example.com", url: "http://h/x", host: "h" }));
    const bad = (async () => new Response("no", { status: 403 })) as unknown as typeof fetch;
    await expect(sendMagicLink({ to: "a@example.com", url: "http://h/x", host: "h" }, bad)).rejects.toThrow(/403/);
    delete process.env.AUTH_RESEND_KEY;
  });
  it("remembers links per address, case-insensitively", () => {
    rememberDevLink("B@x.y", "u1");
    expect(takeDevLink("b@X.Y")).toBe("u1");
  });
});
