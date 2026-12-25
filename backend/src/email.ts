export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY);

/** Sends through Resend when a key is set. Otherwise prints the email, for local development. */
export async function sendEmail(to: string, subject: string, text: string) {
  if (!emailEnabled()) {
    if (process.env.NODE_ENV === "production") console.warn(`Email "${subject}" was not sent: RESEND_API_KEY is not set.`);
    else console.info(`\nEmail to ${to}\n${subject}\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Connora <hello@connora.io>", to, subject, text }),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}: ${await res.text()}`);
}
