# ⚽ FutScore

**Every Match. Every Moment. Stay in the Game.**

FutScore is a football fixtures and live-score application designed to keep football fans updated on the matches that matter. It brings live match updates, upcoming fixtures, and schedules from major football leagues into one convenient platform.

Whether you're checking today's matches, keeping track of live games, or looking ahead to upcoming fixtures, FutScore makes it easier to stay connected to the action.

## ✨ Features

- **Live Matches** – Follow ongoing football matches and stay updated with live scores.
- **Upcoming Fixtures** – Explore scheduled matches and see which teams are playing next.
- **Major Leagues** – Access fixtures from some of the world's biggest football competitions.
- **Match Information** – View essential match details, including teams, kick-off times, and match status.
- **Responsive Design** – Enjoy a seamless experience across desktop, tablet, and mobile devices.

## 🏆 Supported Competitions

FutScore focuses on major football competitions, including:

- English Premier League
- Spanish La Liga
- German Bundesliga
- Italian Serie A
- French Ligue 1
- UEFA Champions League

*Competition availability depends on the football data API.*

## 🛠️ Built With

- **Next.js** – React framework for building the application.
- **Shadcn** - React styling library
- **TypeScript** – Type-safe application development.
- **Tailwind CSS** – Responsive and modern styling.
- **football-data.org** – Football fixtures, live scores, and match data.

## 🚀 Getting Started

To run FutScore locally, follow these steps.

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd futscore
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and add your API keys:

```env
NEXT_FOOTBALL_API_KEY=your_football_data_api_key
```

`NEXT_FOOTBALL_API_KEY` is used server-side by both the featured match carousel and the existing fixtures table. Keep it private and never expose it in client-side code or commit it.

The carousel provider adapter is `lib/fixture-provider.ts`; replace its `getFixtures(from, to)` implementation to use another provider while keeping the normalized `Match` shape. Fixture requests are made server-side by `/api/fixtures`.

The shared carousel photo is served by Wikimedia Commons. Replace `YOUR_CONTACT_EMAIL@example.com` in `app/api/hero-image/route.ts` with a monitored contact address before deployment.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view FutScore.



## 🔗 Data Source

Football data is provided by [football-data.org](https://www.football-data.org/), which supplies fixtures, live match information, league data, and other football statistics.

## 🚀 Deployment

FutScore can be deployed using [Vercel](https://vercel.com/), with the required environment variables configured in the project's deployment settings.

## 📌 Project Goal

FutScore aims to provide a simple, accessible, and convenient way for football fans to follow live matches and upcoming fixtures without having to navigate multiple platforms.

---

**FutScore — Stay Updated. Never Miss a Match.** ⚽