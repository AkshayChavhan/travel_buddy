import NextAuth from "next-auth";
import { buildAuthConfig } from "./config";

// `auth()` gives the session on the server; `handlers` serve /api/auth/*.
export const { handlers, auth, signIn, signOut } = NextAuth(() => buildAuthConfig());
