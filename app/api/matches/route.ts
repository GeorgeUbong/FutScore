import axios from "axios";

import {
  getMatches,
  getMatchesForMonth,
  InvalidMonthError,
  MissingFootballApiKeyError,
} from "@/app/_utils/apiRoutes";

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const month = searchParams.get("month");
  const days = Number(searchParams.get("days") ?? 3);

  try {
    const matches =
      month === null ? await getMatches(days) : await getMatchesForMonth(month);
    return Response.json(matches);
  } catch (error) {
    if (error instanceof MissingFootballApiKeyError) {
      return Response.json({ error: error.message }, { status: 503 });
    }

    if (error instanceof InvalidMonthError) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    if (axios.isAxiosError(error)) {
      const upstreamStatus = error.response?.status;
      console.error("Football data provider request failed:", upstreamStatus, error.message);

      const status =
        upstreamStatus === 400 || upstreamStatus === 403 || upstreamStatus === 429
          ? upstreamStatus
          : 502;
      return Response.json(
        { error: "Could not load fixtures from the football data provider." },
        { status },
      );
    }

    console.error("Unexpected error while loading football matches:", error);
    return Response.json(
      { error: "Unable to load football matches." },
      { status: 500 },
    );
  }
}
