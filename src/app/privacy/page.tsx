import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card } from "@/components/ui/primitives";

export default function PrivacyPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#100F26] text-[#F5F5FF]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <Card className="space-y-5 p-6 sm:p-10">
          <h1 className="font-display text-3xl font-bold text-[#F5F5FF]">
            Privacy Policy
          </h1>
          <p className="text-sm leading-relaxed text-[#A5A4C4]">
            LuckyArena processes creator giveaway metadata, tournament registrations,
            and authentication sessions strictly for transparent prize draws and
            organized esports competition.
          </p>
          <div className="space-y-3 text-sm leading-relaxed text-[#A5A4C4]">
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              1. Official APIs &amp; Zero Credential Harvesting
            </h2>
            <p>
              YouTube Data API v3 and Meta Instagram Graph OAuth integrations access
              only user-authorized public comments or media lists. LuckyArena never
              asks for social media passwords or performs automated scraping.
            </p>
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              2. Verifiable Draw Snapshots
            </h2>
            <p>
              Participant usernames and winning comments selected during a giveaway
              draw are stored with a SHA-256 hash snapshot for public auditability
              on winner reveal pages.
            </p>
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
