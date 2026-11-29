import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function Footer() {
  return (
    <footer className="border-t border-[#303030] bg-[#101010] pt-14 pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <BrandLogo />
            <p className="mt-4 text-xs leading-relaxed text-[#929292]">
              Your Luck. Your Arena. Your Moment. Built for transparent creator
              giveaways and structured esports competition.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-[0.18em] text-[#D4AF72] uppercase">
              Giveaways
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#929292]">
              <li>
                <Link href="/giveaways/youtube" className="hover:text-[#F5F0E8]">
                  YouTube Comment Picker
                </Link>
              </li>
              <li>
                <Link href="/giveaways/instagram" className="hover:text-[#F5F0E8]">
                  Instagram Comment Picker
                </Link>
              </li>
              <li>
                <Link href="/giveaways/manual" className="hover:text-[#F5F0E8]">
                  Manual & CSV Draw
                </Link>
              </li>
              <li>
                <Link href="/giveaways/history" className="hover:text-[#F5F0E8]">
                  Winner Certificates
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-[0.18em] text-[#D4AF72] uppercase">
              Esports Arena
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#929292]">
              <li>
                <Link href="/coc" className="hover:text-[#F5F0E8]">
                  Clash of Clans Flagship
                </Link>
              </li>
              <li>
                <Link href="/tournaments" className="hover:text-[#F5F0E8]">
                  BGMI, Free Fire & Valorant
                </Link>
              </li>
              <li>
                <Link href="/brackets" className="hover:text-[#F5F0E8]">
                  Live Match Brackets
                </Link>
              </li>
              <li>
                <Link href="/leaderboard" className="hover:text-[#F5F0E8]">
                  Global Leaderboards
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold tracking-[0.18em] text-[#D4AF72] uppercase">
              Platform & Governance
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#929292]">
              <li>
                <Link href="/plans" className="hover:text-[#F5F0E8]">
                  Organizer Subscriptions
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-[#F5F0E8]">
                  Integrity & Admin Panel
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#F5F0E8]">
                  About & Compliance
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#F5F0E8]">
                  Contact Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="gold-rule my-8" />

        <div className="space-y-2 text-[11px] leading-relaxed text-[#929292]">
          <p>
            <strong className="text-[#F5F0E8]">
              Independent Fan-Platform & Compliance Notice:
            </strong>{" "}
            LuckyArena is an independent tournament and creator utility platform
            and is not affiliated with, endorsed, sponsored, or specifically
            approved by Supercell, Krafton, Garena, Riot Games, Mojang, Google,
            or Meta. Clash of Clans competitions on LuckyArena follow Supercell
            Tournament Guidelines and Fan Content Policy: player entry is strictly
            free, with no player entry fees, wagering, or pooled-stake payouts.
          </p>
          <p className="pt-1 text-[#737373]">
            © 2026 LuckyArena. Cryptographic server-side
            draws powered by Node <code className="text-[#929292]">crypto.randomInt</code>.
          </p>
        </div>
      </div>
    </footer>
  );
}
