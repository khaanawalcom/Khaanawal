import type { Metadata } from "next";
import { DM_Sans, Playfair_Display } from "next/font/google";
import Toaster from "@/components/Toaster";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  title: "Khaanawal | Homely meals near you",
  description:
    "Discover local Khaanawals serving fresh, comforting meals. Order ahead for your arrival, or simply drop in and dine.",
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${playfair.variable}`}>
      <body className="bg-white text-[#202b24] antialiased selection:bg-[#edf1e6] selection:text-[#617947]">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
