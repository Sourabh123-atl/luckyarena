import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { AuthProvider } from "@/components/auth/auth-context";
import { PwaProvider } from "@/components/pwa/PwaInstallControl";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "LuckyArena | Gaming Giveaways, Comment Pickers & Esports Tournaments",
    template: "%s | LuckyArena",
  },
  description:
    "Discover giveaways, compete in Clash of Clans, Brawl Stars, Hay Day, Clash Royale & multi-game tournaments, and join gaming communities.",
  applicationName: "LuckyArena",
  appleWebApp: {
    capable: true,
    title: "LuckyArena",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090612",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${inter.variable} ${barlowCondensed.variable} ${spaceGrotesk.variable} h-full antialiased dark`}
    >
      <head>
        <meta name="color-scheme" content="dark light" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('luckyarena-theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);document.documentElement.classList.remove('dark','light');document.documentElement.classList.add(t);var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute('content',t);}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#090612] pb-16 text-[#F8F7FF] selection:bg-[#EC4899]/35 selection:text-[#F8F7FF] lg:pb-0">
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-3 z-50 rounded-lg bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-4 py-2 text-sm font-semibold text-[#FFFFFF]"
        >
          Skip to main content
        </a>
        <AuthProvider>
          <ToastProvider>
            <PwaProvider>
              {children}
              <MobileBottomNav />
            </PwaProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
