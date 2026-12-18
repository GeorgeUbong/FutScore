import { connection } from "next/server";

import { getFixtures } from "@/lib/fixture-provider";
import type { Match } from "@/lib/types";

interface FixtureCacheEntry {
  matches: Match[];
  cachedAt: number;
}

const fixtureCache = new Map<string, FixtureCacheEntry>();
const FIVE_MINUTES = 5 * 60 * 1000;
const ONE_MINUTE = 60 * 1000;

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getWindow(now: Date): { from: Date; to: Date } {
  const from = new Date(now);
  const to = new Date(now);
  from.setUTCHours(0, 0, 0, 0);
  to.setUTCHours(0, 0, 0, 0);
  from.setUTCDate(from.getUTCDate() - 5);
  to.setUTCDate(to.getUTCDate() + 5);
  return { from, to };
}

function isLive(match: Match): boolean {
  return match.status === "IN_PLAY" || match.status === "PAUSED";
}

export async function GET(): Promise<Response> {
  await connection();

  const { from, to } = getWindow(new Date());
  const key = `${formatDate(from)}:${formatDate(to)}`;
  const cached = fixtureCache.get(key);
  const now = Date.now();
  const cacheDuration =
    cached?.matches.some(isLive) === true ? ONE_MINUTE : FIVE_MINUTES;

  if (cached && now - cached.cachedAt < cacheDuration) {
    return Response.json({ matches: cached.matches });
  }

  try {
    const matches = await getFixtures(from, to);
    fixtureCache.set(key, { matches, cachedAt: now });
    return Response.json({ matches });
  } catch (error) {
    console.error("Could not refresh featured fixtures:", error);
    return Response.json({ matches: cached?.matches ?? [] });
  }
}
