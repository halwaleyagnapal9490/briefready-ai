import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — turn vague client requests into clear briefs",
  description: "Paste a client's project request. Get an editable brief that separates confirmed requirements from unclear wording and missing decisions, plus questions to send back.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
