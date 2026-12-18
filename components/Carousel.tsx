"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Card, CardContent } from "@/components/card";
import { Skeleton } from "@/components/skeleton";
import { formatKickoff, getMatchStatusLabel } from "@/lib/match-formatters";
import { getImageBucket, msUntilNextBucket } from "@/lib/image-bucket";
import { shuffle } from "@/lib/shuffle";
import type { Match, MatchImage, Slide } from "@/lib/types";

const MAX_SLIDES = 8;
const AUTOPLAY_INTERVAL = 6_000;
const EMPTY_SCORE = "–";
const FIVE_MINUTES = 5 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const MATCH_STATUSES = [
  "SCHEDULED",
  "TIMED",
  "IN_PLAY",
  "PAUSED",
  "FINISHED",
  "POSTPONED",
  "SUSPENDED",
  "CANCELLED",
  "AWARDED",
] as const;

function isMatch(value: unknown): value is Match {
  if (!isRecord(value) || !isRecord(value.homeTeam) || !isRecord(value.awayTeam)) {
    return false;
  }
  if (!isRecord(value.score) || !isRecord(value.competition)) return false;
  const scoreValues = [
    value.score.home,
    value.score.away,
    value.score.halfTimeHome,
    value.score.halfTimeAway,
  ];

  return (
    typeof value.id === "number" &&
    typeof value.utcDate === "string" &&
    MATCH_STATUSES.some((status) => status === value.status) &&
    typeof value.homeTeam.id === "number" &&
    typeof value.homeTeam.name === "string" &&
    (typeof value.homeTeam.crest === "string" || value.homeTeam.crest === null) &&
    typeof value.awayTeam.id === "number" &&
    typeof value.awayTeam.name === "string" &&
    (typeof value.awayTeam.crest === "string" || value.awayTeam.crest === null) &&
    scoreValues.every((score) => score === null || typeof score === "number") &&
    (typeof value.venue === "string" || value.venue === null) &&
    typeof value.competition.id === "number" &&
    typeof value.competition.name === "string"
  );
}

function isMatchImage(value: unknown): value is MatchImage {
  return (
    isRecord(value) &&
    typeof value.url === "string" &&
    (typeof value.author === "string" || value.author === null) &&
    (typeof value.license === "string" || value.license === null) &&
    (typeof value.attribution === "string" || value.attribution === null)
  );
}

function isHeroImageResponse(
  value: unknown,
): value is { image: MatchImage | null; bucket: number } {
  return (
    isRecord(value) &&
    (value.image === null || isMatchImage(value.image)) &&
    typeof value.bucket === "number" &&
    Number.isSafeInteger(value.bucket)
  );
}

function useHeroImage(): MatchImage | null {
  const [image, setImage] = useState<MatchImage | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;
    let storedBucket: number | null = null;
    let inFlight = false;

    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    };

    const schedule = (delay: number) => {
      clearTimer();
      timer = window.setTimeout(() => {
        timer = null;
        void fetchHeroImage();
      }, delay);
    };

    const fetchHeroImage = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      const requestedBucket = getImageBucket();

      try {
        const payload = await requestHeroImage(requestedBucket);
        if (cancelled) return;

        storedBucket = payload.bucket;
        if (payload.bucket !== getImageBucket()) {
          schedule(0);
          return;
        }
        if (payload.image) setImage(payload.image);
        schedule(payload.image ? msUntilNextBucket() + 1_000 : FIVE_MINUTES);
      } catch {
        if (!cancelled) schedule(FIVE_MINUTES);
      } finally {
        inFlight = false;
      }
    };

    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        storedBucket !== null &&
        storedBucket !== getImageBucket()
      ) {
        clearTimer();
        void fetchHeroImage();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    void fetchHeroImage();

    return () => {
      cancelled = true;
      clearTimer();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return image;
}

interface HeroImageLayer {
  image: MatchImage;
  loaded: boolean;
}

interface HeroImageResponse {
  image: MatchImage | null;
  bucket: number;
}

let pendingHeroRequest: {
  bucket: number;
  promise: Promise<HeroImageResponse>;
} | null = null;

function requestHeroImage(bucket: number): Promise<HeroImageResponse> {
  if (pendingHeroRequest?.bucket === bucket) return pendingHeroRequest.promise;

  const promise = fetch(`/api/hero-image?bucket=${bucket}`, { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw new Error("Hero image request failed.");
      const payload: unknown = await response.json();
      if (!isHeroImageResponse(payload)) {
        throw new Error("Hero image response was invalid.");
      }
      return payload;
    })
    .finally(() => {
      if (pendingHeroRequest?.promise === promise) pendingHeroRequest = null;
    });

  pendingHeroRequest = { bucket, promise };
  return promise;
}

function HeroBackground({ image }: { image: MatchImage | null }) {
  const [layerState, setLayerState] = useState<{
    sourceUrl: string | null;
    layers: HeroImageLayer[];
  }>({ sourceUrl: null, layers: [] });
  const fadeTimer = useRef<number | null>(null);

  if (image && image.url !== layerState.sourceUrl) {
    setLayerState((current) => {
      if (current.layers.some((layer) => layer.image.url === image.url)) {
        return { ...current, sourceUrl: image.url };
      }
      const previousLayer = [...current.layers]
        .reverse()
        .find((layer) => layer.loaded);
      return {
        sourceUrl: image.url,
        layers: [
          ...(previousLayer ? [previousLayer] : []),
          { image, loaded: false },
        ],
      };
    });
  }

  useEffect(
    () => () => {
      if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
    },
    [],
  );

  const handleLoad = (url: string) => {
    setLayerState((current) => ({
      ...current,
      layers: current.layers.map((layer) =>
        layer.image.url === url ? { ...layer, loaded: true } : layer,
      ),
    }));
    if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
    fadeTimer.current = window.setTimeout(() => {
      setLayerState((current) =>
        current.sourceUrl === url
          ? {
              ...current,
              layers: current.layers.filter((layer) => layer.image.url === url),
            }
          : current,
      );
      fadeTimer.current = null;
    }, 1_000);
  };

  const handleError = (url: string) => {
    setLayerState((current) => ({
      ...current,
      layers: current.layers.filter((layer) => layer.image.url !== url),
    }));
  };

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
      {layerState.layers.map((layer) => (
        <Image
          key={layer.image.url}
          src={layer.image.url}
          alt=""
          fill
          sizes="100vw"
          priority
          quality={70}
          className={`object-cover transition-opacity duration-1000 motion-reduce:transition-none ${
            layer.loaded ? "opacity-100" : "opacity-0"
          }`}
          onLoad={() => handleLoad(layer.image.url)}
          onError={() => handleError(layer.image.url)}
        />
      ))}
    </div>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function TeamCrest({ team }: { team: Match["homeTeam"] }) {
  const [failed, setFailed] = useState(!team.crest);

  return (
    <span className="relative flex size-20 shrink-0 items-center justify-center rounded-full bg-background/15 p-3 ring-1 ring-foreground/20 sm:size-28 lg:size-40">
      {team.crest && !failed ? (
        <Image
          src={team.crest}
          alt={`${team.name} crest`}
          width={160}
          height={160}
          loading="lazy"
          className="size-full object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          aria-label={`${team.name} crest unavailable`}
          className="font-heading text-xl text-white sm:text-2xl lg:text-4xl"
        >
          {initials(team.name)}
        </span>
      )}
    </span>
  );
}

function getScore(match: Match): string {
  if (match.score.home === null || match.score.away === null) return EMPTY_SCORE;
  return `${match.score.home} – ${match.score.away}`;
}

function FeaturedMatch({
  slide,
  index,
  total,
  active,
  now,
}: {
  slide: Slide;
  index: number;
  total: number;
  active: boolean;
  now: Date;
}) {
  const { match } = slide;
  const status = getMatchStatusLabel(match);
  const showScore =
    match.score.home !== null &&
    match.score.away !== null &&
    !["SCHEDULED", "TIMED"].includes(match.status);

  return (
    <article
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${total}`}
      aria-hidden={!active}
      className="relative z-10 flex min-h-[420px] w-full shrink-0 items-center justify-center overflow-hidden bg-transparent px-5 py-12 text-white sm:min-h-[60vh] sm:px-12 sm:py-16"
    >
      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center text-center">
        <div className="flex flex-col items-center gap-2">
          {status.kind === "live" ? (
            <Badge className="bg-destructive text-primary-foreground">
              <span className="size-1.5 animate-pulse rounded-full bg-current" />
              LIVE
            </Badge>
          ) : status.kind === "finished" ? (
            <Badge variant="secondary" className="text-white">{status.label}</Badge>
          ) : status.kind === "scheduled" ? (
            <Badge variant="secondary" className="text-white">{status.label}</Badge>
          ) : (
            <Badge variant="outline" className="text-white">{status.label}</Badge>
          )}
          {status.kind === "scheduled" && (
            <p className="text-sm font-medium text-white/85">
              {status.detail}
            </p>
          )}
        </div>

        <div className="mt-7 flex w-full items-center justify-center gap-3 sm:mt-10 sm:gap-8">
          <div className="flex min-w-0 flex-1 flex-col items-center gap-3">
            <TeamCrest key={`${match.homeTeam.id}-${match.homeTeam.crest ?? ""}`} team={match.homeTeam} />
            <span className="max-w-full truncate text-sm font-semibold sm:text-base lg:text-lg">
              {match.homeTeam.name}
            </span>
          </div>
          <span
            aria-label={showScore ? "Score" : "versus"}
            className="shrink-0 font-heading text-2xl sm:text-4xl lg:text-6xl"
          >
            {showScore ? getScore(match) : "V"}
          </span>
          <div className="flex min-w-0 flex-1 flex-col items-center gap-3">
            <TeamCrest key={`${match.awayTeam.id}-${match.awayTeam.crest ?? ""}`} team={match.awayTeam} />
            <span className="max-w-full truncate text-sm font-semibold sm:text-base lg:text-lg">
              {match.awayTeam.name}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center gap-1">
          {match.venue && (
            <p className="max-w-full truncate text-sm text-white/80">
              {match.venue}
            </p>
          )}
          {status.kind === "scheduled" ? (
            <p className="font-semibold">{formatKickoff(match.utcDate, now)}</p>
          ) : status.kind === "live" ? (
            <div className="flex items-center gap-3">
              <span className="font-semibold tabular-nums">{getScore(match)}</span>
              {status.detail && (
                <span className="text-sm text-white/85">{status.detail}</span>
              )}
            </div>
          ) : status.kind === "finished" ? (
            <p className="font-semibold tabular-nums">{getScore(match)}</p>
          ) : null}
          <p className="mt-1 text-sm text-white/75">
            {match.competition.name}
          </p>
        </div>
      </div>
    </article>
  );
}

function CarouselSkeleton() {
  return (
    <div
      aria-label="Loading featured matches"
      className="relative min-h-[420px] overflow-hidden bg-gradient-to-br from-primary via-primary/90 to-secondary p-6 sm:min-h-[60vh]"
    >
      <div className="absolute inset-0 bg-primary/60" />
      <div className="relative z-10 flex min-h-[372px] flex-col items-center justify-center gap-7 sm:min-h-[calc(60vh-3rem)]">
        <Skeleton className="h-6 w-24 bg-foreground/20" />
        <div className="flex items-center gap-6 sm:gap-12">
          <Skeleton className="size-20 rounded-full bg-foreground/20 sm:size-36" />
          <Skeleton className="h-8 w-10 bg-foreground/20" />
          <Skeleton className="size-20 rounded-full bg-foreground/20 sm:size-36" />
        </div>
        <Skeleton className="h-5 w-48 bg-foreground/20" />
      </div>
    </div>
  );
}

export default function Carousel() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const touchStart = useRef<number | null>(null);
  const touchResumeTimer = useRef<number | null>(null);
  const heroImage = useHeroImage();

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/fixtures", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load featured fixtures.");
        const payload: unknown = await response.json();
        if (!isRecord(payload) || !Array.isArray(payload.matches)) {
          throw new Error("The featured fixtures response was invalid.");
        }

        const matches = payload.matches.filter(isMatch);
        const uniqueMatches = [...new Map(matches.map((match) => [match.id, match])).values()];
        setSlides(
          shuffle(uniqueMatches)
            .slice(0, MAX_SLIDES)
            .map((match) => ({ match })),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setSlides([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reducedMotion || hovered || focused || touching || slides.length < 2) return;
    const timer = window.setInterval(
      () => setActiveIndex((index) => (index + 1) % slides.length),
      AUTOPLAY_INTERVAL,
    );
    return () => window.clearInterval(timer);
  }, [focused, hovered, reducedMotion, slides.length, touching]);

  useEffect(
    () => () => {
      if (touchResumeTimer.current !== null) {
        window.clearTimeout(touchResumeTimer.current);
      }
    },
    [],
  );

  const goTo = (index: number) => {
    if (slides.length === 0) return;
    setActiveIndex((index + slides.length) % slides.length);
  };

  const pauseTouchThenResume = () => {
    setTouching(true);
    if (touchResumeTimer.current !== null) {
      window.clearTimeout(touchResumeTimer.current);
    }
    touchResumeTimer.current = window.setTimeout(() => setTouching(false), 3_000);
  };

  if (loading) return <CarouselSkeleton />;

  if (slides.length === 0) {
    return (
      <Card className="mx-4 mt-4 sm:mx-6 lg:mx-auto lg:max-w-7xl">
        <CardContent className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-8 text-center">
          <h2 className="font-heading text-xl text-primary sm:text-2xl">
            No featured matches right now
          </h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Check back soon for live scores and upcoming fixtures.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured football matches"
      tabIndex={0}
      className="relative isolate min-h-[420px] overflow-hidden bg-gradient-to-br from-primary via-primary/90 to-secondary text-white outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:min-h-[60vh] sm:max-h-[680px]"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setFocused(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          goTo(activeIndex + 1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          goTo(activeIndex - 1);
        }
      }}
      onPointerDown={(event) => {
        if (event.pointerType === "touch") {
          touchStart.current = event.clientX;
          setTouching(true);
        }
      }}
      onPointerUp={(event) => {
        if (event.pointerType !== "touch" || touchStart.current === null) return;
        const distance = event.clientX - touchStart.current;
        if (Math.abs(distance) > 40) {
          goTo(activeIndex + (distance < 0 ? 1 : -1));
        }
        touchStart.current = null;
        pauseTouchThenResume();
      }}
      onPointerCancel={() => {
        touchStart.current = null;
        pauseTouchThenResume();
      }}
    >
      <HeroBackground image={heroImage} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-primary/95 via-primary/75 to-primary/45"
      />

      {reducedMotion ? (
        <div className="relative z-10 min-h-[420px] sm:min-h-[60vh]">
          {slides.map((slide, index) => (
            <div
              key={slide.match.id}
              className={`absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${
                index === activeIndex ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <FeaturedMatch
                slide={slide}
                index={index}
                total={slides.length}
                active={index === activeIndex}
                now={now}
              />
            </div>
          ))}
        </div>
      ) : (
        <div
          className="relative z-10 flex min-h-[420px] transition-transform duration-700 ease-out motion-reduce:transition-none sm:min-h-[60vh]"
          style={{
            transform: `translateX(-${activeIndex * 100}%)`,
          }}
        >
          {slides.map((slide, index) => (
            <FeaturedMatch
              key={slide.match.id}
              slide={slide}
              index={index}
              total={slides.length}
              active={index === activeIndex}
              now={now}
            />
          ))}
        </div>
      )}

      {heroImage?.attribution && (
        <p className="absolute bottom-3 left-3 z-20 max-w-[55%] truncate text-xs text-white/75">
          Photo: {heroImage.attribution}
        </p>
      )}

      {slides.length > 1 && (
        <>
          <div className="absolute inset-x-4 top-1/2 z-20 hidden -translate-y-1/2 justify-between sm:flex">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Previous match"
              className="text-white"
              onClick={() => goTo(activeIndex - 1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Next match"
              className="text-white"
              onClick={() => goTo(activeIndex + 1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <div
            className="absolute inset-x-0 bottom-5 z-20 flex justify-center gap-2"
            aria-label="Choose a match"
          >
            {slides.map((slide, index) => (
              <button
                key={slide.match.id}
                type="button"
                aria-label={`Go to match ${index + 1} of ${slides.length}`}
                aria-current={index === activeIndex ? "true" : undefined}
                onClick={() => goTo(index)}
                className={`size-2.5 rounded-full ring-2 ring-white/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                  index === activeIndex ? "bg-white" : "bg-transparent"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
