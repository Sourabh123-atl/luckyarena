import { NextResponse } from "next/server";
import { readStore } from "@/lib/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const store = await readStore();

  if (id) {
    const draw = store.giveawayDraws.find((d) => d.id === id);
    if (!draw) {
      return NextResponse.json({ error: "Winner record not found." }, { status: 404 });
    }
    return NextResponse.json({ draw });
  }

  return NextResponse.json({ draws: store.giveawayDraws });
}
