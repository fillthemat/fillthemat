import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { WebAnalytics } from "@/components/web-analytics";
import "./globals.css";

// Brand face: a confident geometric sans that holds up at display sizes.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-brand",
  display: "swap",
});

// Only a few dashboard settings use it, so pages fetch it when they show it.
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

export const metadata: Metadata = {
  title: "Fill the Mat",
  description:
    "AI-powered trial booking for martial arts schools. Convert leads into booked trial classes.",
  other: {
    "facebook-domain-verification": "zle4chddz4toilwk5971mjng3loji1",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`dark ${jakarta.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <WebAnalytics />
      </body>
    </html>
  );
}
