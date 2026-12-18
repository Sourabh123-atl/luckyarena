import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function Footer() {
  return (
    <footer className="border-t border-[#242C4A] bg-[#090B16] pt-14 pb-24 lg:pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <BrandLogo />
            <p className="mt-4 text-xs leading-relaxed text-[#A5A4C4]">
              Your Luck. Your Arena. Your Moment. Discover giveaways, compete in
              tournaments, and join vibrant gaming communities with cryptographically
              verifiable fairness.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-[0.18em] text-[#A78BFA] uppercase">
              Games &amp; Tournaments
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#A5A4C4]">
              <li>
                <Link href="/coc" className="transition-colors hover:text-[#F5F5FF]">
                  Clash of Clans (Flagship)
                </Link>
              </li>
              <li>
                <Link href="/games/brawl-stars" className="transition-colors hover:text-[#F5F5FF]">
                  Brawl Stars
                </Link>
              </li>
              <li>
                <Link href="/games/hay-day" className="transition-colors hover:text-[#F5F5FF]">
                  Hay Day
                </Link>
              </li>
              <li>
                <Link href="/games/clash-royale" className="transition-colors hover:text-[#F5F5FF]">
                  Clash Royale
                </Link>
              </li>
              <li>
                <Link href="/tournaments" className="transition-colors hover:text-[#F5F5FF]">
                  All Tournaments &amp; Games
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-[0.18em] text-[#A78BFA] uppercase">
              Giveaways &amp; Pickers
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#A5A4C4]">
              <li>
                <Link href="/giveaways/youtube" className="transition-colors hover:text-[#F5F5FF]">
                  YouTube Comment Picker
                </Link>
              </li>
              <li>
                <Link href="/giveaways/instagram" className="transition-colors hover:text-[#F5F5FF]">
                  Instagram Comment Picker
                </Link>
              </li>
              <li>
                <Link href="/giveaways/tiktok" className="transition-colors hover:text-[#F5F5FF]">
                  TikTok &amp; Facebook Pickers
                </Link>
              </li>
              <li>
                <Link href="/giveaways/manual" className="transition-colors hover:text-[#F5F5FF]">
                  Manual Entry Picker
                </Link>
              </li>
              <li>
                <Link href="/giveaways/history" className="transition-colors hover:text-[#F5F5FF]">
                  Winner History &amp; Reveals
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-[0.18em] text-[#A78BFA] uppercase">
              Company &amp; Legal
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#A5A4C4]">
              <li>
                <Link href="/about" className="transition-colors hover:text-[#F5F5FF]">
                  About LuckyArena
                </Link>
              </li>
              <li>
                <Link href="/community" className="transition-colors hover:text-[#F5F5FF]">
                  Community &amp; Teams
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition-colors hover:text-[#F5F5FF]">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="transition-colors hover:text-[#F5F5FF]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="transition-colors hover:text-[#F5F5FF]">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="arena-divider my-8" />

        <div className="space-y-2 text-[11px] leading-relaxed text-[#A5A4C4]">
          <p>
            <strong className="text-[#F5F5FF]">
              Independent Fan-Platform &amp; Compliance Notice:
            </strong>{" "}
            LuckyArena is an independent tournament and creator utility platform
            and is not affiliated with, endorsed, sponsored, or specifically
            approved by Supercell, Krafton, Garena, Riot Games, Mojang, Google,
            TikTok, or Meta. Supercell game competitions follow Supercell
            Tournament Guidelines and Fan Content Policy: player entry is strictly
            free, with no player entry fees, wagering, or pooled-stake payouts.
          </p>
          <p className="pt-1 text-[#A5A4C4]/75">
            © 2026 LuckyArena. Server-side draws powered by Node{" "}
            <code className="text-[#F5F5FF]">crypto.randomInt</code> with SHA-256
            pool verification.
          </p>
        </div>
      </div>
    </footer>
  );
}
