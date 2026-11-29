import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { readStore, writeStore } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim();
    const message = String(body?.message || "").trim();

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Name, email, and message are required." },
        { status: 400 }
      );
    }

    const store = await readStore();
    if (!Array.isArray(store.contactMessages)) store.contactMessages = [];

    const record = {
      id: `msg-${randomUUID().slice(0, 8)}`,
      name,
      email,
      message,
      status: "open" as const,
      createdAt: new Date().toISOString(),
    };
    store.contactMessages.unshift(record);
    await writeStore(store);
    return NextResponse.json({ message: record }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save inquiry." },
      { status: 500 }
    );
  }
}
