import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card } from "@/components/ui/primitives";

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#101010] text-[#F5F0E8]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl flex-1 px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.2em] text-[#D4AF72] uppercase">
          About LuckyArena
        </p>
        <h1 className="font-display mt-2 text-4xl font-semibold text-[#F5F0E8]">
          Built for Auditable Fairness &amp; Competitive Integrity
        </h1>
        <div className="mt-8 space-y-6">
          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold text-[#D4AF72]">
              Cryptographic Giveaway Draws
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#929292]">
              Every YouTube, Instagram, and manual giveaway draw snapshots the
              filtered participant pool into a canonical SHA-256 hash on the
              server before selecting winners with Node.js{" "}
              <code className="text-[#F5F0E8]">crypto.randomInt</code>. Results
              can be verified and exported as downloadable certificates.
            </p>
          </Card>

          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold text-[#D4AF72]">
              Official API-First Integrations
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#929292]">
              LuckyArena never scrapes social media websites or asks for
              Instagram passwords. YouTube uses official Data API v3{" "}
              <code className="text-[#F5F0E8]">commentThreads.list</code>,
              Instagram uses official Meta OAuth for eligible Professional
              accounts, and Clash of Clans uses the official Supercell Developer
              API with full manual &amp; CSV fallbacks.
            </p>
          </Card>

          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold text-[#D4AF72]">
              Clash of Clans Tournament Policy
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#929292]">
              All Clash of Clans competitions on LuckyArena are free for players
              to enter, following Supercell Tournament Guidelines and applicable
              gaming regulations. Organizer subscriptions are strictly SaaS tools
              for branding and bracket management, independent of match outcomes.
            </p>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}
