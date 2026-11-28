import { handlers } from "@/server/auth";

// Every Auth.js endpoint: sign-in, callback, session, sign-out, CSRF.
export const { GET, POST } = handlers;
