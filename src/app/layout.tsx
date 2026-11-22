import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NEXT FKG",
  description: "Sistem manajemen operasional akademik FKG",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
