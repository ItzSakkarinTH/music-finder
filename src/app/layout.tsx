import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI Song Finder — ค้นหาเพลงลูกทุ่งด้วย AI",
  description: "ค้นหาเพลงลูกทุ่งด้วยการพิมพ์ พูด หรือฮัมเพลง ขับเคลื่อนด้วย Word2Vec และ Whisper",
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,       // ป้องกัน iOS auto-zoom เมื่อกด input
  userScalable: false,
  themeColor: '#f5f4f0', // สี status bar บน iOS/Android
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
