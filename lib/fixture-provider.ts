import "server-only";

import type { Match, MatchStatus } from "@/lib/types";

const FOOTBALL_DATA_URL = "https://api.football-data.org/v4/matches";
const ALLOWED_STATUSES = new Set<MatchStatus>([
  "SCHEDULED",
  "TIMED",
  "IN_PLAY",
  "PAUSED",
  "FINISHED",
  "POSTPONED",
  "SUSPENDED",
  "CANCELLED",
  "AWARDED",
]);

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredRecord(value: unknown, field: string): JsonRecord {
  if (!isRecord(value)) throw new Error(`Football provider returned invalid ${field}.`);
  return value;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Football provider returned invalid ${field}.`);
  }
  return value;
}

function requiredNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Football provider returned invalid ${field}.`);
  }
  return value;
}

function optionalScore(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeTeam(value: unknown, field: string): Match["homeTeam"] {
  const team = requiredRecord(value, field);
  const crest = team.crest;

  return {
    id: requiredNumber(team.id, `${field}.id`),
    name: requiredString(team.name, `${field}.name`),
    crest: typeof crest === "string" && crest.length > 0 ? crest : null,
  };
}

function normalizeMatch(value: unknown): Match {
  const match = requiredRecord(value, "match");
  const status = requiredString(match.status, "match.status");
  if (!ALLOWED_STATUSES.has(status as MatchStatus)) {
    throw new Error(`Football provider returned unsupported match status: ${status}.`);
  }

  const score = requiredRecord(match.score, "match.score");
  const fullTime = isRecord(score.fullTime) ? score.fullTime : {};
  const halfTime = isRecord(score.halfTime) ? score.halfTime : {};
  const competition = requiredRecord(match.competition, "match.competition");

  return {
    id: requiredNumber(match.id, "match.id"),
    utcDate: requiredString(match.utcDate, "match.utcDate"),
    status: status as MatchStatus,
    homeTeam: normalizeTeam(match.homeTeam, "match.homeTeam"),
    awayTeam: normalizeTeam(match.awayTeam, "match.awayTeam"),
    score: {
      home: optionalScore(fullTime.home),
      away: optionalScore(fullTime.away),
      halfTimeHome: optionalScore(halfTime.home),
      halfTimeAway: optionalScore(halfTime.away),
    },
    venue: typeof match.venue === "string" ? match.venue : null,
    competition: {
      id: requiredNumber(competition.id, "match.competition.id"),
      name: requiredString(competition.name, "match.competition.name"),
    },
  };
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addUtcDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

async function getProviderMatches(from: Date, to: Date): Promise<Match[]> {
  const apiKey = process.env.NEXT_FOOTBALL_API_KEY;
  if (!apiKey) throw new Error("NEXT_FOOTBALL_API_KEY is not configured.");

  const matches: Match[] = [];
  let rangeStart = from;

  while (rangeStart <= to) {
    const rangeEnd = addUtcDays(rangeStart, 9);
    const chunkEnd = rangeEnd < to ? rangeEnd : to;
    const url = new URL(FOOTBALL_DATA_URL);
    url.searchParams.set("dateFrom", formatDate(rangeStart));
    url.searchParams.set("dateTo", formatDate(chunkEnd));

    const response = await fetch(url, {
      headers: { "X-Auth-Token": apiKey },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`Football provider request failed with status ${response.status}.`);
    }

    const payload: unknown = await response.json();
    const data = requiredRecord(payload, "response");
    if (!Array.isArray(data.matches)) {
      throw new Error("Football provider returned an invalid matches list.");
    }

    matches.push(...data.matches.map(normalizeMatch));
    rangeStart = addUtcDays(chunkEnd, 1);
  }

  return [...new Map(matches.map((match) => [match.id, match])).values()];
}

export async function getFixtures(from: Date, to: Date): Promise<Match[]> {
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
    throw new Error("Invalid fixture date range.");
  }

  return getProviderMatches(from, to);
}
