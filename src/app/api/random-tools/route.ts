import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mode = String(body?.mode || "names");

    if (mode === "number") {
      const min = Math.floor(Number(body?.min ?? 1));
      const max = Math.floor(Number(body?.max ?? 100));
      const count = Math.min(Math.max(1, Math.floor(Number(body?.count ?? 1))), 25);
      const allowDuplicates = Boolean(body?.allowDuplicates);

      if (max <= min) {
        return NextResponse.json(
          { error: "Maximum must be greater than minimum." },
          { status: 400 }
        );
      }

      const rangeSize = max - min + 1;
      const results: number[] = [];

      if (!allowDuplicates && count <= rangeSize && rangeSize <= 10000) {
        const pool = new Set<number>();
        while (pool.size < count) {
          pool.add(randomInt(min, max + 1));
        }
        results.push(...pool);
      } else {
        for (let i = 0; i < count; i++) {
          results.push(randomInt(min, max + 1));
        }
      }

      return NextResponse.json({
        results,
        algorithm: "node:crypto.randomInt",
        timestamp: new Date().toISOString(),
      });
    }

    const items: string[] = Array.isArray(body?.items)
      ? body.items.map((x: unknown) => String(x).trim()).filter(Boolean)
      : [];
    const count = Math.min(Math.max(1, Number(body?.count ?? 1)), items.length || 1);

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one entry." },
        { status: 400 }
      );
    }

    const pool = [...items];
    const winners: Array<{ index: number; value: string }> = [];
    for (let i = 0; i < count; i++) {
      const pickedIdx = randomInt(0, pool.length);
      const val = pool.splice(pickedIdx, 1)[0];
      winners.push({
        index: items.indexOf(val),
        value: val,
      });
    }

    return NextResponse.json({
      winners,
      algorithm: "node:crypto.randomInt",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Random tool error." },
      { status: 500 }
    );
  }
}
