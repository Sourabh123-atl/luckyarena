import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { AuthProvider } from "@/components/auth/auth-context";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "LuckyArena | Giveaways, Comment Pickers & Esports Tournaments",
    template: "%s | LuckyArena",
  },
  description:
    "All-in-one creator giveaway management, cryptographically fair YouTube & Instagram comment pickers, and multi-game esports tournaments featuring Clash of Clans.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${playfair.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#101010] text-[#F5F0E8] selection:bg-[#D4AF72]/30 selection:text-[#F5F0E8]">
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-3 z-50 rounded-md bg-[#D4AF72] px-4 py-2 text-sm font-semibold text-[#101010]"
        >
          Skip to main content
        </a>
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
