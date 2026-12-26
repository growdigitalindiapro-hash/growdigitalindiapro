import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Grow Digital India Pro | Find. Connect. Grow.",
  description: "India's business discovery and trade network for buyers, sellers and suppliers.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
