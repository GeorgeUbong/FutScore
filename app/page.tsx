"use client"

import { useEffect, useState } from "react";
import Image from "next/image";
import { CalendarDays, Heart, RefreshCw } from "lucide-react";

import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Calendar } from "@/components/calendar";
import { Card, CardContent } from "@/components/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/popover";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/pagination";
import { Skeleton } from "@/components/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/table";
import Carousel from "@/components/Carousel";

import Loading from "./loading";
import Logo from "../public/Fut_Logo_2.png";
import type { Match as TableMatch, MatchesResponse, Team } from "./_utils/apiRoutes";

/* ---------------------------- Config ---------------------------- */

const COMPANY_NAME = "FutScore";
const PAGE_SIZE = 14;
const INTRO_TEXT = {
  title: "Every Match. Every Moment. Stay in the Game.",
  body: "Never miss a moment of the action. Explore live scores, upcoming fixtures, and match schedules from the world's biggest football leagues, all in one place. Stay updated, follow your favourite competitions, and keep the excitement of football within reach.",
} as const;

const SCHEDULE_OPTIONS = [
  { label: "3 days", days: 3 },
  { label: "7 days", days: 7 },
  { label: "10 days", days: 10 },
  { label: "20 days", days: 20 },
] as const;

/* ---------------------------- Helpers --------------------------- */

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

const parseMonth = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(year, monthNumber - 1, 1);
};

const formatMonth = (month: string | null) =>
  month
    ? parseMonth(month).toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    })
    : "Choose month";

const describeError = (error: unknown): string => {
  const status =
    error instanceof MatchesRequestError
      ? error.status
      : (error as { status?: number; response?: { status?: number } })?.status ??
      (error as { response?: { status?: number } })?.response?.status;
  if (status === 429) {
    return "Too many requests. The free plan allows about 10 per minute, so wait a moment and retry.";
  }
  if (status === 403) {
    return "Your plan doesn't include some of these competitions.";
  }
  if (status === 400) {
    return "That date range isn't supported. Try a shorter schedule.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "We couldn't load the fixtures. Check your connection and try again.";
};

class MatchesRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "MatchesRequestError";
  }
}

const isMatchesResponse = (value: unknown): value is MatchesResponse =>
  typeof value === "object" &&
  value !== null &&
  "matches" in value &&
  Array.isArray(value.matches);

type PageItem = number | "ellipsis";

const getPageItems = (current: number, total: number): PageItem[] => {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const items: PageItem[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) items.push("ellipsis");
  for (let i = start; i <= end; i++) items.push(i);
  if (end < total - 1) items.push("ellipsis");
  items.push(total);
  return items;
};

/* -------------------------- Small parts ------------------------- */

function Crest({
  src,
  className = "h-6 w-6",
}: {
  src?: string | null;
  className?: string;
}) {
  if (!src) return <span className={`${className} shrink-0`} aria-hidden="true" />;

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={`${className} shrink-0 object-contain`}
      onError={(e) => {
        e.currentTarget.style.visibility = "hidden";
      }}
    />
  );
}

function TeamLabel({ team }: { team: Team }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Crest src={team.crest} />
      <span className="truncate font-medium text-foreground" title={team.name}>
        {team.shortName || team.name}
      </span>
    </span>
  );
}

function MatchStatusCell({ match }: { match: TableMatch }) {
  const { status, score } = match;
  const home = score.fullTime.home ?? "-";
  const away = score.fullTime.away ?? "-";

  if (status === "IN_PLAY" || status === "PAUSED") {
    return (
      <div className="flex items-center justify-end gap-2">
        <span className="font-semibold tabular-nums text-foreground">
          {home} – {away}
        </span>
        <Badge variant="destructive" className="animate-pulse">
          Live
        </Badge>
      </div>
    );
  }

  if (status === "FINISHED") {
    return (
      <div className="flex items-center justify-end gap-2">
        <span className="font-semibold tabular-nums text-foreground">
          {home} – {away}
        </span>
        <Badge variant="secondary">FT</Badge>
      </div>
    );
  }

  if (status === "SCHEDULED" || status === "TIMED") {
    return <span className="text-sm text-muted-foreground">Upcoming</span>;
  }

  const label = status.charAt(0) + status.slice(1).toLowerCase();
  return <span className="text-sm text-muted-foreground">{label}</span>;
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <TableRow key={i} className="hover:bg-transparent">
          <TableCell className="py-4">
            <Skeleton className="h-4 w-20" />
          </TableCell>
          <TableCell className="hidden md:table-cell">
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-56 max-w-full" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-4 w-16" />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

/* ----------------------------- Page ----------------------------- */

export default function Frontend() {
  const [days, setDays] = useState<number>(3);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarViewMonth, setCalendarViewMonth] = useState(() => new Date());
  const [matches, setMatches] = useState<TableMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [minimumLoadingElapsed, setMinimumLoadingElapsed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [page, setPage] = useState(1);

  const selectSchedule = (nextDays: number) => {
    if (nextDays === days && selectedMonth === null) return;

    setLoading(true);
    setError(null);
    setPage(1);
    setSelectedMonth(null);
    setDays(nextDays);
  };

  const selectMonth = (month: string) => {
    if (month === selectedMonth) return;

    setLoading(true);
    setError(null);
    setPage(1);
    setSelectedMonth(month || null);
  };

  const handleCalendarOpenChange = (open: boolean) => {
    if (open) {
      setCalendarViewMonth(selectedMonth ? parseMonth(selectedMonth) : new Date());
    }
    setCalendarOpen(open);
  };

  const retryMatches = () => {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setMinimumLoadingElapsed(true), 2500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const filter = selectedMonth
      ? `month=${encodeURIComponent(selectedMonth)}`
      : `days=${days}`;

    fetch(`/api/matches?${filter}`, { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json();

        if (!response.ok) {
          const message =
            typeof payload === "object" &&
              payload !== null &&
              "error" in payload &&
              typeof payload.error === "string"
              ? payload.error
              : "We couldn't load the fixtures. Check your connection and try again.";
          throw new MatchesRequestError(response.status, message);
        }

        if (!isMatchesResponse(payload)) {
          throw new Error("The football data provider returned an invalid response.");
        }

        return payload;
      })
      .then((res) => {
        if (!cancelled) setMatches(res.matches);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setMatches([]);
          setError(describeError(e));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [days, reloadKey, selectedMonth]);

  /* Derived pagination values */
  const total = matches.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageStart = (page - 1) * PAGE_SIZE;
  const pageRows = matches.slice(pageStart, pageStart + PAGE_SIZE);
  const showPagination = total > PAGE_SIZE;

  const goToPage = (next: number) =>
    setPage(Math.min(Math.max(next, 1), totalPages));

  const showTable = loading || (!error && total > 0);

  if (!minimumLoadingElapsed) {
    return <Loading />;
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <Carousel />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Company name & support CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Image
              src={Logo}
              alt={`${COMPANY_NAME} logo`}
              className="h-9 w-9 shrink-0 object-contain sm:h-10 sm:w-10"
              priority
            />
            <h1 className="font-heading text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              {COMPANY_NAME}
            </h1>
          </div>
          <Button
            nativeButton={false}
            variant="secondary"
            size="lg"
            className="h-11 gap-2 rounded-[12px] border-[1.5px] hover:scale-105 border-primary bg-secondary px-5 text-sm font-semibold text-primary shadow-[0_3px_0_0_var(--color-primary)] transition-all hover:bg-secondary-300 active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--color-primary)]"
            render={
              <a
                href="https://buymeamalt.com/@ubxx"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <Heart className="size-4 shrink-0" aria-hidden="true" />
            Buy me zobo
          </Button>
        </div>
        <p className="mt-3 max-w-3xl font-body text-sm leading-6 text-muted-foreground sm:text-base">
          <span className="font-semibold text-foreground">
            {INTRO_TEXT.title}
          </span>{" "}
          {INTRO_TEXT.body}
        </p>

        {/* Schedule selector */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 flex items-center gap-2 text-sm font-medium text-foreground">
              <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />
              Schedule
            </span>
            {SCHEDULE_OPTIONS.map((option) => {
              const active = selectedMonth === null && option.days === days;
              return (
                <Button
                  key={option.days}
                  size="sm"
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  onClick={() => selectSchedule(option.days)}
                >
                  {option.label}
                </Button>
              );
            })}
            <Popover open={calendarOpen} onOpenChange={handleCalendarOpenChange}>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant={selectedMonth ? "default" : "outline"}
                    aria-label="Choose fixture month"
                  >
                    <CalendarDays aria-hidden="true" />
                    {formatMonth(selectedMonth)}
                  </Button>
                }
              />
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  captionLayout="dropdown"
                  startMonth={new Date(1900, 0)}
                  endMonth={new Date(2199, 11)}
                  month={calendarViewMonth}
                  onMonthChange={setCalendarViewMonth}
                  selected={selectedMonth ? parseMonth(selectedMonth) : undefined}
                  onSelect={(date) => {
                    if (!date) return;
                    selectMonth(
                      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
                    );
                    setCalendarOpen(false);
                  }}
                />
              </PopoverContent>
            </Popover>
          </div>

          {!loading && !error && total > 0 && (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Showing {pageStart + 1}–{pageStart + pageRows.length} of {total} fixtures
            </p>
          )}
        </div>

        {/* Error state */}
        {error && !loading && (
          <Card className="mt-4">
            <CardContent className="flex flex-col items-start gap-4 p-6">
              <p className="text-sm text-destructive">{error}</p>
              <Button onClick={retryMatches}>
                <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
                Try again
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Empty state */}
        {!loading && !error && total === 0 && (
          <Card className="mt-4">
            <CardContent className="flex flex-col items-start gap-4 p-6">
              <p className="text-sm text-muted-foreground">
                No fixtures in this window. Pick a longer schedule to see what&apos;s coming up.
              </p>
              <Button onClick={() => selectSchedule(10)}>Show next 10 days</Button>
            </CardContent>
          </Card>
        )}

        {/* Fixtures table */}
        {showTable && (
          <div className="mt-4 rounded-md border">
            <Table>
              <TableCaption className="sr-only">
                Upcoming fixtures for the selected schedule
              </TableCaption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-28">Kick-off</TableHead>
                  <TableHead className="hidden md:table-cell">Competition</TableHead>
                  <TableHead>Match</TableHead>
                  <TableHead className="text-right">Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <SkeletonRows />
                ) : (
                  pageRows.map((match) => (
                    <TableRow key={match.id}>
                      <TableCell className="whitespace-nowrap py-4 align-middle">
                        <div className="font-medium">{formatDate(match.utcDate)}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatTime(match.utcDate)}
                        </div>
                      </TableCell>

                      <TableCell className="hidden align-middle md:table-cell">
                        <span className="flex items-center gap-2">
                          <Crest src={match.area?.flag} className="h-4 w-6" />
                          <span className="text-sm">{match.competition.name}</span>
                        </span>
                      </TableCell>

                      <TableCell className="align-middle">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                          <div className="min-w-0 sm:w-40">
                            <TeamLabel team={match.homeTeam} />
                          </div>
                          <span className="hidden text-xs text-muted-foreground sm:inline">
                            vs
                          </span>
                          <div className="min-w-0 sm:w-40">
                            <TeamLabel team={match.awayTeam} />
                          </div>
                        </div>
                        <span className="mt-1 block text-xs text-muted-foreground md:hidden">
                          {match.competition.name}
                        </span>
                      </TableCell>

                      <TableCell className="align-middle">
                        <MatchStatusCell match={match} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && showPagination && (
          <div className="mt-6">
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    tabIndex={page === 1 ? -1 : undefined}
                    aria-disabled={page === 1}
                    onClick={(e) => {
                      e.preventDefault();
                      goToPage(page - 1);
                    }}
                    className={page === 1 ? "pointer-events-none opacity-50" : undefined}
                  />
                </PaginationItem>

                {getPageItems(page, totalPages).map((item, index) =>
                  item === "ellipsis" ? (
                    <PaginationItem key={`ellipsis-${index}`}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={item}>
                      <PaginationLink
                        href="#"
                        isActive={item === page}
                        onClick={(e) => {
                          e.preventDefault();
                          goToPage(item);
                        }}
                      >
                        {item}
                      </PaginationLink>
                    </PaginationItem>
                  )
                )}

                <PaginationItem>
                  <PaginationNext
                    href="#"
                    tabIndex={page === totalPages ? -1 : undefined}
                    aria-disabled={page === totalPages}
                    onClick={(e) => {
                      e.preventDefault();
                      goToPage(page + 1);
                    }}
                    className={
                      page === totalPages ? "pointer-events-none opacity-50" : undefined
                    }
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>
    </main>
  );
}