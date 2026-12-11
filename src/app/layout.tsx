import { DM_Sans, Manrope } from "next/font/google";
import type { Metadata } from "next";
import "./globals.css";

const bodyFont = DM_Sans({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-dm-sans",
});

const headingFont = Manrope({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "NEXT FKG",
  description: "Sistem manajemen operasional akademik FKG",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html className={`${bodyFont.variable} ${headingFont.variable} font-sans`} lang="id">
      <body>{children}</body>
    </html>
  );
}
