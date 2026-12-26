import type { Metadata } from "next";
import { Visits } from "@/components/visits";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "Connora, where work gets done, and opportunities turn into revenue", template: "%s · Connora" },
  description: "Connora, where work gets done, and opportunities turn into revenue. Start your 14-day free trial.",
  openGraph: { title: "Connora", description: "Projects, paid introductions, GTM intelligence and fundraising in one business ecosystem." },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}<Visits /></body>
    </html>
  );
}
