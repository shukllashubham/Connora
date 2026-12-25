import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "Connora · Where business gets connected and work gets done", template: "%s · Connora" },
  description: "Connora is where business gets connected, work gets done, and opportunities turn into revenue. Start your 14-day free trial.",
  openGraph: { title: "Connora", description: "Projects, paid introductions, GTM intelligence and fundraising in one platform for founders." },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
