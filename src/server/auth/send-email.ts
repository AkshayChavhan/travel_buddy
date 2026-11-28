import { rememberDevLink } from "./dev-links";

// One function, two backends: Resend's HTTP API when keyed, the dev store
// otherwise. Keeping the plain-text body here means the email reads the
// same in both.

export type MagicMail = { to: string; url: string; host: string };

export async function sendMagicLink(mail: MagicMail, fetchFn: typeof fetch = fetch): Promise<void> {
  const key = process.env.AUTH_RESEND_KEY;
  if (!key) {
    rememberDevLink(mail.to, mail.url);
    return;
  }
  const res = await fetchFn("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.AUTH_EMAIL_FROM ?? "Travel Buddy <login@travelbuddy.example>",
      to: mail.to,
      subject: `Your Travel Buddy sign-in link`,
      text: magicText(mail),
    }),
  });
  if (!res.ok) throw new Error(`Email could not be sent (${res.status})`);
}

export function magicText({ url, host }: MagicMail): string {
  return [
    `Tap the link to sign in to Travel Buddy on ${host}:`,
    "",
    url,
    "",
    "The link works once and expires in 24 hours. If you did not ask for it, ignore this email.",
  ].join("\n");
}
