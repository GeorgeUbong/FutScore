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

export interface FixtureTeam {
  id: number;
  name: string;
  crest: string | null;
}

export interface Match {
  id: number;
  utcDate: string;
  status: MatchStatus;
  homeTeam: FixtureTeam;
  awayTeam: FixtureTeam;
  score: {
    home: number | null;
    away: number | null;
    halfTimeHome: number | null;
    halfTimeAway: number | null;
  };
  venue: string | null;
  competition: {
    id: number;
    name: string;
  };
}

export interface MatchImage {
  url: string;
  author: string | null;
  license: string | null;
  attribution: string | null;
}

export interface Slide {
  match: Match;
}
