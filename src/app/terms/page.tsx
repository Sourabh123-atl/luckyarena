import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card } from "@/components/ui/primitives";

export default function TermsPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#100F26] text-[#F5F5FF]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <Card className="space-y-5 p-6 sm:p-10">
          <h1 className="font-display text-3xl font-bold text-[#F5F5FF]">
            Terms of Service &amp; Fair Play Guidelines
          </h1>
          <p className="text-sm leading-relaxed text-[#A5A4C4]">
            LuckyArena provides random comment pickers and free-to-enter gaming
            tournament management tools.
          </p>
          <div className="space-y-3 text-sm leading-relaxed text-[#A5A4C4]">
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              1. Free-to-Enter Supercell &amp; Community Compliance
            </h2>
            <p>
              All Clash of Clans, Brawl Stars, Hay Day, and Clash Royale events hosted
              on LuckyArena are strictly free to enter for players. No entry fees,
              wagering, or pooled-stake payouts are permitted.
            </p>
            <h2 className="font-display text-lg font-semibold text-[#F5F5FF]">
              2. Unbiased Server-Side Winner Selection
            </h2>
            <p>
              Giveaway winners are selected exclusively on the server using Node{" "}
              <code className="text-[#F5F5FF]">crypto.randomInt</code> over the
              eligible participant pool. Visual reveal animations never alter or
              override draw outcomes.
            </p>
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
