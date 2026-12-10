import "server-only";

import axios from "axios";


const API_KEY: string | undefined = process.env.NEXT_FOOTBALL_API_KEY;
const BASE_URL = "https://api.football-data.org/v4";
const MAX_RANGE_DAYS = 10;
const MAX_LOOKAHEAD_DAYS = 20;

/* ----------------------------- Types ----------------------------- */

export type MatchStatus =
  | "SCHEDULED"
  | "TIMED"
  | "IN_PLAY"
  | "PAUSED"
  | "FINISHED"
  | "POSTPONED"
  | "SUSPENDED"
  | "CANCELLED"
  | "AWARDED";

export interface Area {
  id: number;
  name: string;
  code: string;
  flag: string;
}

export interface Competition {
  id: number;
  name: string;
  code: string;
  type: string;
  emblem: string;
}

export interface Season {
  id: number;
  startDate: string;
  endDate: string;
  currentMatchday: number;
  winner: unknown | null;
}

export interface Team {
  id: number;
  name: string;
  shortName: string;
  tla: string;
  crest: string;
}

export interface ScoreLine {
  home: number | null;
  away: number | null;
}

export interface Score {
  winner: "HOME_TEAM" | "AWAY_TEAM" | "DRAW" | null;
  duration: string;
  fullTime: ScoreLine;
  halfTime: ScoreLine;
}

export interface Match {
  area: Area;
  competition: Competition;
  season: Season;
  id: number;
  utcDate: string;
  status: MatchStatus;
  matchday: number;
  stage: string;
  group: string | null;
  lastUpdated: string;
  homeTeam: Team;
  awayTeam: Team;
  score: Score;
  odds: { msg: string };
  referees: unknown[];
}

export interface MatchesResponse {
  filters: {
    dateFrom: string;
    dateTo: string;
    permission: string;
  };
  resultSet: {
    count: number;
    competitions: string;
    first: string;
    last: string;
    played: number;
  };
  matches: Match[];
}

export class MissingFootballApiKeyError extends Error {
  constructor() {
    super("The football API key is not configured on the server.");
    this.name = "MissingFootballApiKeyError";
  }
}

export class InvalidMonthError extends Error {
  constructor() {
    super("Select a valid month.");
    this.name = "InvalidMonthError";
  }
}

/* ---------------------------- Helpers ---------------------------- */

const formatDate = (date: Date): string => date.toISOString().split("T")[0];

const addDays = (date: Date, days: number): Date => {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
};

/** Turns whatever number the frontend sends into a safe lookahead range. */
const sanitizeDays = (days: number): number => {
  const n = Math.floor(Number(days));
  if (Number.isNaN(n)) return 1;
  return Math.min(Math.max(n, 1), MAX_LOOKAHEAD_DAYS);
};

const getMatchesForDateRange = async (
  startDate: Date,
  endDate: Date,
): Promise<MatchesResponse> => {
  if (!API_KEY) {
    throw new MissingFootballApiKeyError();
  }

  const responses: MatchesResponse[] = [];
  let chunkStart = startDate;

  while (chunkStart <= endDate) {
    const chunkEnd = addDays(chunkStart, MAX_RANGE_DAYS - 1);
    const dateTo = chunkEnd < endDate ? chunkEnd : endDate;
    const response = await axios.get<MatchesResponse>(`${BASE_URL}/matches`, {
      headers: { "X-Auth-Token": API_KEY },
      params: {
        dateFrom: formatDate(chunkStart),
        dateTo: formatDate(dateTo),
      },
      timeout: 10000,
    });

    responses.push(response.data);
    chunkStart = addDays(dateTo, 1);
  }

  const matchesById = new Map<number, Match>();
  for (const response of responses) {
    for (const match of response.matches) {
      matchesById.set(match.id, match);
    }
  }

  const matches = [...matchesById.values()].sort(
    (a, b) => Date.parse(a.utcDate) - Date.parse(b.utcDate),
  );
  const firstResponse = responses[0];

  return {
    ...firstResponse,
    filters: {
      ...firstResponse.filters,
      dateFrom: formatDate(startDate),
      dateTo: formatDate(endDate),
    },
    resultSet: {
      ...firstResponse.resultSet,
      count: matches.length,
      competitions: [...new Set(matches.map((match) => match.competition.code))].join(","),
      first: matches.length > 0 ? formatDate(new Date(matches[0].utcDate)) : formatDate(startDate),
      last:
        matches.length > 0
          ? formatDate(new Date(matches[matches.length - 1].utcDate))
          : formatDate(endDate),
      played: matches.filter((match) => match.status === "FINISHED").length,
    },
    matches,
  };
};

/* ----------------------------- API calls ------------------------- */

/** Get matches from today through the requested number of days ahead. */
export async function getMatches(days: number = 3): Promise<MatchesResponse> {
  const today = new Date();
  return getMatchesForDateRange(today, addDays(today, sanitizeDays(days)));
}

/** Get matches for a calendar month, split into ranges accepted by the API. */
export async function getMatchesForMonth(month: string): Promise<MatchesResponse> {
  if (!/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new InvalidMonthError();
  }

  const [year, monthNumber] = month.split("-").map(Number);
  const startDate = new Date(Date.UTC(year, monthNumber - 1, 1));
  const endDate = new Date(Date.UTC(year, monthNumber, 0));

  return getMatchesForDateRange(startDate, endDate);
}