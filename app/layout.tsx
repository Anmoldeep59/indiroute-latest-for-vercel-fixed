import type { Metadata } from "next";
import "./globals.css";
import "./india-home.css";

export const metadata: Metadata = {
  title: "IndiRoute — Shop in India, Delivered Worldwide",
  description: "Your Indian shopping address. Shop across India, consolidate your parcels and ship them worldwide.",
  other: { "codex-preview": "development" },
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
