/**
 * Needs both the key and a sender. Set EMAIL_FROM only once Resend has verified its domain: from then on sign-up waits
 * for a confirmed email, so if sending didn't work, nobody new could get in.
 */
export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Sends through Resend when it is set up. Otherwise prints the email, for local development. */
export async function sendEmail(to: string, subject: string, text: string) {
  if (!emailEnabled()) {
    if (process.env.NODE_ENV === "production") console.warn(`Email "${subject}" was not sent: RESEND_API_KEY or EMAIL_FROM is not set.`);
    else console.info(`\nEmail to ${to}\n${subject}\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${await res.text()}`);
  // Without the address, so logs hold no personal data. The id finds the email in Resend.
  console.info(`Resend accepted "${subject}": ${((await res.json()) as { id?: string }).id}`);
}
