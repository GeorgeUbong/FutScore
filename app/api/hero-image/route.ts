import { connection } from "next/server";

import { getImageBucket, msUntilNextBucket } from "@/lib/image-bucket";
import type { MatchImage } from "@/lib/types";

const SEARCH_QUERIES = [
  "football match action",
  "soccer players on the pitch",
  "football stadium pitch match",
  "football players playing field",
  "soccer match goal",
] as const;
const WIKIMEDIA_API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT =
  "FutScore/1.0 (shared football hero image; contact: YOUR_CONTACT_EMAIL@example.com)";
const ALLOWED_LICENSE = /^(CC BY(?:-SA)?(?:\s|$)|CC0(?:\s|$)|Public domain)/i;

interface WikimediaImageInfo {
  url: string;
  width: number;
  height: number;
  mime: string;
  thumburl?: string;
  extmetadata?: Record<string, { value?: string }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanMetadata(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || null;
}

function isImageInfo(value: unknown): value is WikimediaImageInfo {
  return (
    isRecord(value) &&
    typeof value.url === "string" &&
    typeof value.width === "number" &&
    typeof value.height === "number" &&
    typeof value.mime === "string" &&
    (value.thumburl === undefined || typeof value.thumburl === "string") &&
    (value.extmetadata === undefined || isRecord(value.extmetadata))
  );
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

async function searchWikimedia(query: string, revalidate: number): Promise<MatchImage[]> {
  const url = new URL(WIKIMEDIA_API);
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrsearch", `filetype:bitmap ${query}`);
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrlimit", "30");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|size|mime|extmetadata");
  url.searchParams.set("iiurlwidth", "1920");
  url.searchParams.set("format", "json");

  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(10_000),
    next: { revalidate },
  });
  if (!response.ok) {
    throw new Error(`Wikimedia request failed with status ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !isRecord(payload.query)) {
    throw new Error("Wikimedia returned an invalid search response.");
  }
  const pages = payload.query.pages;
  if (pages === undefined) {
    return [];
  }
  if (!isRecord(pages)) throw new Error("Wikimedia returned an invalid page list.");

  return Object.values(pages).flatMap((page) => {
    if (!isRecord(page) || !Array.isArray(page.imageinfo)) return [];
    const info = page.imageinfo[0];
    if (!isImageInfo(info)) return [];
    if (
      info.mime !== "image/jpeg" ||
      info.width < 1600 ||
      info.height <= 0 ||
      info.width / info.height < 1.3
    ) {
      return [];
    }

    const metadata = info.extmetadata;
    const license = cleanMetadata(
      isRecord(metadata) && isRecord(metadata.LicenseShortName)
        ? metadata.LicenseShortName.value
        : null,
    );
    if (!license || !ALLOWED_LICENSE.test(license)) return [];

    const author = cleanMetadata(
      isRecord(metadata) && isRecord(metadata.Artist) ? metadata.Artist.value : null,
    );
    const imageUrl = info.thumburl ?? info.url;
    try {
      const parsedImageUrl = new URL(imageUrl);
      if (
        parsedImageUrl.protocol !== "https:" ||
        parsedImageUrl.hostname !== "upload.wikimedia.org"
      ) {
        return [];
      }
    } catch {
      return [];
    }

    return [{
      url: imageUrl,
      author,
      license,
      attribution: author ? `${author} / ${license}` : license,
    }];
  });
}

function jsonResponse(
  image: MatchImage | null,
  bucket: number,
  cacheControl: string,
): Response {
  return Response.json(
    { image, bucket },
    { headers: { "Cache-Control": cacheControl } },
  );
}

export async function GET(): Promise<Response> {
  await connection();
  const bucket = getImageBucket();
  const revalidate = Math.max(60, Math.floor(msUntilNextBucket() / 1000));

  try {
    const random = mulberry32(bucket);
    const queryIndex = Math.floor(random() * SEARCH_QUERIES.length);
    const query = SEARCH_QUERIES[queryIndex] ?? SEARCH_QUERIES[0];
    const candidates = await searchWikimedia(query, revalidate);
    candidates.sort((first, second) => first.url.localeCompare(second.url));
    const candidateIndex = Math.floor(random() * candidates.length);
    const image = candidates[candidateIndex] ?? null;

    if (!image) return jsonResponse(null, bucket, "no-store");

    const maxAge = Math.max(60, Math.floor(msUntilNextBucket() / 1000));
    return jsonResponse(image, bucket, `public, s-maxage=${maxAge}`);
  } catch (error) {
    console.error("Could not load the shared hero image:", error);
    return jsonResponse(null, bucket, "no-store");
  }
}
