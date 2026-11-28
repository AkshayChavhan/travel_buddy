// Where magic links go when there is no email key (docs/PENDING.md row 4):
// the server console, and this in-memory store that a dev-only endpoint
// reads so tests and a developer can sign in without a mailbox.

const links = new Map<string, { url: string; at: number }>();

export function rememberDevLink(email: string, url: string) {
  links.set(email.toLowerCase(), { url, at: Date.now() });
  console.log(`[auth] magic link for ${email}: ${url}`);
}

export function takeDevLink(email: string): string | null {
  const key = email.toLowerCase();
  const entry = links.get(key);
  if (!entry) return null;
  links.delete(key); // one read, like one click
  return entry.url;
}

/** Only when explicitly enabled; never in production by accident. */
export const devLinksEnabled = () => process.env.AUTH_DEV_LINKS === "1";
