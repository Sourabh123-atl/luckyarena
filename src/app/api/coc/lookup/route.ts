import { NextResponse } from "next/server";
import { fetchOfficialCocClan, fetchOfficialCocPlayer } from "@/lib/coc-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "clan";
  const tag = searchParams.get("tag") || "";

  if (!tag.trim()) {
    return NextResponse.json(
      { error: "Please provide a valid Clash of Clans tag (e.g. #2PP0J89R)." },
      { status: 400 }
    );
  }

  if (type === "player") {
    const result = await fetchOfficialCocPlayer(tag);
    return NextResponse.json(result);
  }

  const result = await fetchOfficialCocClan(tag);
  return NextResponse.json(result);
}
