import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/lib/AuthContext";
import { GameProvider } from "@/lib/GameContext";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const DESCRIPTION =
  "A blind-bid NBA draft. $25, five roster slots, and the legends on the board. Play the CPU, take on friends 1v1 or in groups of up to 8, or chase the weekly challenge.";

// What link previews show (iMessage, Slack, Discord, X): the card in
// public/og.png plus this title and description.
export const metadata: Metadata = {
  metadataBase: new URL("https://www.courtsidegm.com"),
  title: "Courtside GM",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    url: "https://www.courtsidegm.com",
    siteName: "Courtside GM",
    title: "Courtside GM: outbid your friends for NBA legends",
    description: DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Courtside GM: a blind-bid NBA draft game" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Courtside GM: outbid your friends for NBA legends",
    description: DESCRIPTION,
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#0a0a0a] text-white`}
      >
        <AuthProvider>
          <GameProvider>{children}</GameProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
