import { LandingClient } from "@/components/landing/LandingClient";

export default function HomePage() {
  return (
    <LandingClient
      initialStats={{
        totalGiveaways: 2,
        totalTournaments: 7,
        totalParticipants: 1644,
        totalWinners: 3,
      }}
    />
  );
}
