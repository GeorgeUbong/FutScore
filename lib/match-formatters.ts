import type { Match, MatchStatus } from "@/lib/types";

export type MatchStatusLabel =
  | { kind: "finished"; label: "Full Time / Match Ended" }
  | { kind: "live"; label: "LIVE"; detail: "Half Time" | null }
  | { kind: "scheduled"; label: "Upcoming"; detail: "Don't miss out" }
  | { kind: "interrupted"; label: string }
  | { kind: "other"; label: string };

const INTERRUPTED_STATUSES: Partial<Record<MatchStatus, string>> = {
  POSTPONED: "Postponed",
  CANCELLED: "Cancelled",
  SUSPENDED: "Suspended",
};

export function getMatchStatusLabel(
  match: Pick<Match, "status">,
): MatchStatusLabel {
  if (match.status === "FINISHED" || match.status === "AWARDED") {
    return { kind: "finished", label: "Full Time / Match Ended" };
  }

  if (match.status === "IN_PLAY" || match.status === "PAUSED") {
    return {
      kind: "live",
      label: "LIVE",
      detail: match.status === "PAUSED" ? "Half Time" : null,
    };
  }

  if (match.status === "SCHEDULED" || match.status === "TIMED") {
    return { kind: "scheduled", label: "Upcoming", detail: "Don't miss out" };
  }

  const interruptedLabel = INTERRUPTED_STATUSES[match.status];
  if (interruptedLabel) return { kind: "interrupted", label: interruptedLabel };

  return {
    kind: "other",
    label: match.status.charAt(0) + match.status.slice(1).toLowerCase(),
  };
}

export function formatKickoff(utcDate: string, now: Date = new Date()): string {
  const kickoff = new Date(utcDate);
  if (Number.isNaN(kickoff.getTime())) return "Kick-off time to be confirmed";

  const sameLocalDay =
    kickoff.getFullYear() === now.getFullYear() &&
    kickoff.getMonth() === now.getMonth() &&
    kickoff.getDate() === now.getDate();
  const day = sameLocalDay
    ? "Today"
    : new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(kickoff);
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(kickoff);

  return `${day} · ${time}`;
}
