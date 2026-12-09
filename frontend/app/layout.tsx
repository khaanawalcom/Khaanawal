import type { Metadata } from "next";
import { DM_Sans, Playfair_Display } from "next/font/google";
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
  title: "Khanaval | Homely meals near you",
  description:
    "Discover local Khanavals serving fresh, comforting meals. Order ahead for your arrival, or simply drop in and dine.",
  icons: {
    icon: encodeURI("/images/खानावळ Thali Logo Without Top Swoosh.png"),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${playfair.variable}`}>
      <body className="bg-white text-[#202b24] antialiased selection:bg-[#e8f1e7] selection:text-[#286647]">
        {children}
      </body>
    </html>
  );
}
