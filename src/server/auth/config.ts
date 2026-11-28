import type { NextAuthConfig } from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { getDb } from "@/server/db";
import { accounts, sessions, users, verificationTokens } from "@/server/db/schema";
import { sendMagicLink } from "./send-email";

// Auth.js configuration. Built per request because the database is opened
// lazily; NextAuth accepts an async factory for exactly this.

export const googleEnabled = () => Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export async function buildAuthConfig(): Promise<NextAuthConfig> {
  const db = await getDb();
  return {
    adapter: DrizzleAdapter(db, { usersTable: users, accountsTable: accounts, sessionsTable: sessions, verificationTokensTable: verificationTokens }),
    // A signed cookie the phone can read offline; no session table lookups.
    session: { strategy: "jwt", maxAge: 60 * 24 * 60 * 60 },
    // Production must set AUTH_SECRET (docs/PENDING.md); development gets a
    // fixed value so the cookie survives restarts.
    secret: process.env.AUTH_SECRET ?? (process.env.NODE_ENV === "production" ? undefined : "travel-buddy-dev-secret"),
    trustHost: true, // localhost in dev and tests; the host header is the deployment's own
    pages: { signIn: "/login", verifyRequest: "/login?sent=1", error: "/login" },
    providers: [
      ...(googleEnabled() ? [Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })] : []),
      Resend({
        id: "email",
        name: "Email",
        apiKey: process.env.AUTH_RESEND_KEY ?? "unused",
        from: process.env.AUTH_EMAIL_FROM ?? "Travel Buddy <login@travelbuddy.example>",
        // Our own sender: Resend when keyed, console + dev store otherwise.
        async sendVerificationRequest({ identifier, url }) {
          await sendMagicLink({ to: identifier, url, host: new URL(url).host });
        },
      }),
    ],
    callbacks: {
      // The user id rides in the token so API routes can find the account
      // without a database read.
      jwt({ token, user }) {
        if (user?.id) token.userId = user.id;
        return token;
      },
      session({ session, token }) {
        if (typeof token.userId === "string") session.user.id = token.userId;
        return session;
      },
    },
  };
}
