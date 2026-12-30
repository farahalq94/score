# Game Night · قيم نايت

A private score & history tracker for Kuwaiti gatherings — diwaniyas, family
lunches, girls' and boys' gatherings, friends and teens. Track **Dominoes
(دومينو)**, **Chess (شطرنج)**, **Hand (هند)**, **Hand Rusi (هند روسي)** and
**Koot (كوت)**, plus any custom game you add.

Built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4 and Supabase.
The visual language follows the **Tally** design system (deep purple, ivory &
ebony, champagne for first place; Lexend + Readex Pro for Arabic + Space
Grotesk for scores).

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no Supabase keys the app runs in **local
mode**: everything is saved in this browser (survives refreshes).

## Switch on Supabase (sign-in + sync across devices)

1. Create a project at supabase.com.
2. In the SQL editor, run the files in `supabase/migrations/` in order.
3. Copy `.env.example` to `.env.local` and fill in the project URL and anon key.
4. Restart `npm run dev`. You'll get a sign-in screen; each account's data is
   private (row level security on every table) and syncs live across devices.
   Everyone at the gathering can sign in to the same account on their phone.

New accounts start empty, with only the built-in games.

### Players are accounts

Every player in cloud mode is a real account with a profile (name, username,
photo). Hosts add friends with an invite link or QR code (`/join`), or by asking
an exact username; nobody is added until they accept. The database enforces it.

### Live scoreboard

A host can turn on a link for one game (`/live?code=…`). Anyone with it can watch
and send reactions without an account. `live_game()` returns only that game's
names, photos and scores; nicknames and notes stay private. Scores always come
from the database, never from the broadcast channel.

### Tournaments

`tournaments.data` stores the entries and what happened in each match. The
bracket, league table and champion are worked out from it (`src/lib/tournament.ts`),
so correcting a game's score corrects the tournament too.

### Game Night Plus (paid games)

Uno is free. Starting any other game needs a yearly pass once
`plus_config.plus_required` is `true`; friends of the host play free. Payments go
through Tap in the Edge Function `supabase/functions/plus`, which needs one
secret, `TAP_SECRET_KEY` (Supabase › Edge Functions › Secrets). To go live:

1. Add Tap's **test** key, set `plus_required = true` and buy a pass with a test card.
2. Replace it with the **live** key and set `accept_test = false`, which also
   stops passes bought with test cards from counting.

A pass is given when the buyer returns to the app, when Tap's webhook arrives, or
the next time they open the app: unfinished payments from the last 7 days are
checked with Tap again (`recoverPayments` in `src/lib/store/account.ts`).

Deploy the function with JWT verification off: it checks the signed-in user
itself, and Tap's webhook has no user.

### Forfeits written by AI

When someone opens the forfeit wheel, the Edge Function
`supabase/functions/forfeits` asks an AI model (through OpenRouter) for ideas that
fit the game, in English and Kuwaiti Arabic. It is sent the game's name and type,
whether a player or a team lost, and how close it was: never names, photos or
notes. It needs one secret, `OPENROUTER_API_KEY`, and credit on that account.
Deploy it with JWT verification off; it checks the signed-in user itself. Each
person can ask 40 times a day, and everyone together 1,000.

In local mode, or if the AI doesn't answer, the ready-made forfeits in
`src/lib/forfeits.ts` are used. The prompt is in `prompt.ts`; the model is set in
`index.ts`.

## What's inside

| Area | Where |
| --- | --- |
| Database schema, RLS, realtime | `supabase/migrations/` |
| Row types | `src/lib/types.ts` |
| Built-in games & default rules | `src/lib/games.ts` |
| Scoring engine (totals, placements, winners, end conditions) | `src/lib/scoring.ts` |
| Statistics (streaks, head-to-head, ratings, leaderboards) | `src/lib/stats.ts` |
| Domain actions (pure `db → db` functions) | `src/lib/actions.ts` |
| Store: diffs every change into row upserts/deletes | `src/lib/store/store.tsx` |
| Local / Supabase adapters | `src/lib/store/adapters.ts` |
| English / Arabic strings | `src/lib/i18n.ts` |

### How data flows

Every change is a pure function `(db) => db` (see `actions.ts`). The store
diffs the old and new snapshot by row identity and sends only changed rows to
the adapter, so the same code works for local storage and Supabase. Whenever a
session's rounds, result or status change, `finalizeSession` recomputes every
participant's `final_score`, `placement` and `outcome`, so statistics always
reflect corrected scores.

### Scoring rules

Round-based games (dominoes, the card games, custom games) share one engine
configured per game and per session:

- **Who wins:** highest or lowest score
- **Game ends:** at a target score, after N rounds, or when you decide
- individual or team play, number of teams, player limits
- negative scores on/off, quick-score buttons, house-rules note

The card games ship with neutral starter settings: set your own house rules in
**Games › Edit rules** (they are not assumed). You can also override the
winner manually when finishing a game.

Chess records White wins / Black wins / Draw with date and time, and shows the
head-to-head record with a one-tap rematch that swaps colours.

### Ranking

Leaderboards rank by a smoothed win rate:
`(wins + ½·draws + 2) / (games + 4)`. A player with 4 wins from 4 games can't
outrank someone with 18 wins from 20. In team games every team member gets the
team's result; head-to-head only counts opponents on the other team.

### Records are never lost

Players who have played can only be archived, never deleted (the database
enforces this with `on delete restrict`). Deleting a group keeps its games.
Early accounts were seeded with demo rows (`is_demo = true`). Where they still
exist, **Settings › Demo data** removes them; demo players used in real games
are archived instead.

## Adding a game

Round-based: type its name and pick a type when starting a game, or use
**Games › Add a game** — no code needed. The type only sets the icon and
neutral starting values (`GAME_KINDS` in `src/lib/games.ts`). A new scoring
engine: add a value to `engine` in the schema and types, a summary branch in
`scoring.ts`, and a play component next to `src/components/play/`.

## Installing it as an app

The production build is an installable web app (PWA): it has its own icon, opens
full screen and works offline. Settings › Install the app shows how on each device.

- Fully offline use is for local mode. With Supabase the app opens offline, but games need a connection.
- It must be served over HTTPS (localhost is the exception).
- Offline support (`public/sw.js`) is only registered in production: `npm run build && npm start`.
- In local mode, data belongs to one browser and one address. On iPhone the installed
  app doesn't share data with Safari. Add the Supabase keys to sync.
- To change the icon, edit and run `node scripts/make-icons.mjs`.

## Hosting

- Live: https://score-kohl-theta.vercel.app (pushes to `main` deploy automatically).
- Database: Supabase project `score`. The schema is in `supabase/migrations/`.
- In Supabase › Authentication › URL Configuration, the Site URL must be the live address,
  or the links in confirmation emails won't open the app.

## Backups

`scripts/backup.mjs` saves a complete copy of the database (accounts included) to `~/Game Night backups`. launchd runs it daily at 21:00 (`~/Library/LaunchAgents/com.gamenight.backup.plist`) and at login; the newest 60 copies are kept. It needs a Supabase secret key in the macOS Keychain, saved with:

```bash
security add-generic-password -U -a supabase -s game-night-backup -w
```

To restore, create a new Supabase project, run every file in `supabase/migrations` in order, then run the output of `node scripts/restore.mjs "<copy>.json.gz" > restore.sql`. The copies contain private data: don't commit or share them.
