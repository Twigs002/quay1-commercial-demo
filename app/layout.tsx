import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Quay 1 Commercial",
  description: "Commercial map and stock platform for Quay 1 International Realty.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
