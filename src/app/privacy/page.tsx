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
            <h2
              id="data-deletion"
              className="font-display pt-2 text-lg font-semibold text-[#F5F5FF]"
            >
              3. Instagram &amp; Meta Data Deletion Instructions
            </h2>
            <p>
              LuckyArena keeps Meta/Instagram OAuth tokens exclusively inside
              short-lived, <code className="text-[#F5F5FF]">HttpOnly</code>{" "}
              browser session cookies and never stores Instagram passwords. You
              can revoke access and clear all connected Instagram session data at
              any time in three ways:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Click <strong className="text-[#F5F5FF]">Disconnect</strong> on{" "}
                <code className="text-[#F5F5FF]">/giveaways/instagram</code> to
                immediately purge active OAuth session cookies.
              </li>
              <li>
                Open your Facebook{" "}
                <strong className="text-[#F5F5FF]">
                  Settings &amp; Privacy &rarr; Business Integrations
                </strong>{" "}
                (or Instagram{" "}
                <strong className="text-[#F5F5FF]">
                  Apps and Websites
                </strong>
                ) and remove <strong className="text-[#F5F5FF]">LuckyArena</strong>.
              </li>
              <li>
                Automated Meta Data Deletion requests are handled at{" "}
                <code className="text-[#F5F5FF]">
                  /api/auth/instagram/data-deletion
                </code>{" "}
                with signed-request verification.
              </li>
            </ul>
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
