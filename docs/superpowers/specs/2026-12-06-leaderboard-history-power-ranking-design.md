# Leaderboard history, Power Ranking and player profiles - design

Date: 2026-12-06. Status: draft for owner approval.

## Intent

The kuudra.net site already shows the live Infernal Kuudra top 10 (leaderboard.html, fed by the iq-runs
service). The owner wants the site to become the place where players see the whole competitive story:

- every past Daily, Weekly and Monthly leaderboard, not only the current one;
- a lifetime **Power Ranking** that rewards consistency: points for every top 10 finish, forever;
- a **player profile** for each player: points, wins, finishes, who they play with.

No rewards are attached to points at launch, but it is meant to be taken seriously: only verified runs
count, and points must be correct and explainable.

## Goals

1. Browse any closed Daily / Weekly / Monthly period of the Fastest Runs leaderboard (◀ ▶ stepper).
2. Power Ranking page with two tabs: Players and Parties.
3. Player profile page, opened by clicking any player name on the site.
4. One eye-catching "Leaderboards ▾" dropdown in the nav of every page (Fastest Runs, Power Ranking).

## Non-goals

- Rewards, roles or in-game display for points (may come later).
- Seasons or point resets.
- Name search box (profiles are reached by clicking names; a search can come later).
- Admin tools on the site (admin stays in the iq-runs CLI).
- Changing the Discord bot. The mod only gets the ban message described below.

## Anti-goals (failure even if it "works")

- Unverified runs (fewer than 2 IQ submitters) earning points.
- Points that change with no admin action behind it, or that nobody can explain from the rules on the page.
- Anything that risks the VPS services going down (license API, iq-chat, iq-discord-bot).
- Copy that reads like AI or "IQ language". No "—" and no "·" in any new text; use a plain "-".

## Constraints

- Site: static HTML/CSS/JS, no build step, same look as the current site (assets/css/styles.css,
  Inter + Space Grotesk, purple theme). Repo `iq-landing-page`, branch `feat/leaderboard`, never pushed by
  Claude.
- Backend: iq-runs (Node 22, TypeScript, Fastify, pg) on the Contabo VPS at
  `https://license.kuudra.net/api/v1/runs`. Deploy = folder swap with a tarball; the owner runs every VPS
  command himself, one block at a time, each with backup, expected output and undo. Claude never touches
  the VPS.
- All player-facing text in English.
- Times: periods are in UTC-4 (Hypixel time, no DST): Daily at 00:00, Weekly on Monday 00:00, Monthly on
  the 1st 00:00 (same as `src/periods.ts`).
- DB today: ~65 runs, 8.6 MB. Small, but the design must stay correct and fast at tens of thousands of
  runs.

## Approaches considered (computing points)

1. **On the fly from `runs`, cached (chosen by the owner).** One SQL query per category groups runs by
   period, keeps the best run per party per period, takes the top 10 of each closed period and sums
   points. Cached in memory; recomputed when a period closes or the admin log changes. No new table, no
   migration needed for data. Re-scoring after an invalidation is automatic.
2. Materialized `period_results` table filled at period close. Faster reads but needs a job, a migration,
   and explicit re-scoring on invalidate/restore.
3. Compute in the site's JS from raw runs. Rejected: leaks all runs, slow, logic in two places.

## Scoring rules (decided by the owner)

| Category | #1 | each place below | #10 |
|---|---|---|---|
| Daily | 10 | -1 | 1 |
| Weekly | 100 | -10 | 10 |
| Monthly | 3,000 | -300 | 300 |
| Lifetime | 0 | - | - |

So place `p` (1-10) earns `base * (11 - p) / 10` with base 10 / 100 / 3000.

- Only **VERIFIED** runs count (at least 2 distinct IQ submitters), always, regardless of the
  `RUNS_LB_INCLUDE_UNVERIFIED` env.
- Only **closed** periods score. The current day/week/month earns nothing until it ends.
- Points never reset (lifetime ranking, no seasons).
- **Party scoring:** each party (same `party_key`) scores once per period, with its best run in that
  period. The top 10 of a period is the top 10 parties ranked that way.
- **Player scoring:** a player earns the points of every party they were in that placed in a period's
  top 10, so one player can score several times in the same period (with different parties). The player
  still appears once in the Players ranking, with the total.
- Excluded runs, same as the live leaderboard: invalidated, `dryrun-*` and `sim-*` servers, and any run
  with a hidden or banned member. If an admin invalidates/restores/hides/bans later, the affected periods
  are scored again with the new data (that is what approach 1 gives for free).
- **Ties in run time:** the earlier run (`ended_at`, then id) ranks higher, as today.
- **Ties in points:** alphabetical by player name (Players tab) or by the party's display string
  (members' names sorted case-insensitively and joined with ", ") on the Parties tab.

## Pages

Mockups (open in a browser; they load `/files/styles.css` from the brainstorm server, so in the repo
they render unstyled unless the path is changed to `../../../../assets/css/styles.css`):
`docs/superpowers/specs/mockups/leaderboard-and-power-ranking.html`,
`docs/superpowers/specs/mockups/player-profile.html`.

### Nav (all pages)

Right after the logo: a single amber "Leaderboards ▾" button (smaller than Download, no icon). Clicking
or hovering opens a menu with two entries, both with a green NEW badge: "Fastest Runs" and
"Power Ranking". No descriptions in the menu. The old plain "Leaderboard" nav link goes away. Footer links:
Fastest Runs and Power Ranking.

### Fastest Runs (existing `leaderboard.html`, reworked)

- Eyebrow "Leaderboard", title "Fastest Infernal Kuudra Run", intro "The 10 fastest runs right now.
  Click one to see how it went, phase by phase."
- Category tabs Daily / Weekly / Monthly / Lifetime (as today) plus a stepper on the right:
  `◀  Today  ▶` with a small line under it (date and "resets in 14h"). ◀ goes back one period, ▶ forward;
  ▶ is disabled on the current period. Past periods show the date ("Dec 5, 2026", "Nov 23 - Nov 29",
  "November 2026"). Lifetime has no stepper.
- The selected period lives in the URL (`?period=daily&date=2026-12-05`) so a link to a past day works and
  the profile can link to it.
- Rows and the splits panel stay as today. Player names become links to their profile.
- "How it works" cards (humanized copy from the mockup): Just play, Backed by your party, Fresh start,
  Bragging rights.

### Power Ranking (new `power-ranking.html`)

- Eyebrow "Power Ranking", title "Best Kuudra players of all time" (Parties tab: same page), intro
  "Who keeps showing up at the top. Every top 10 finish adds points, and they never go away."
- Tabs Players / Parties. Rows: rank, name(s) (links to profiles), wins, top 10 finishes, points. The #1
  row has the gold border.
- Shows the top 50; a "Show more" button loads the next 50.
- "How it works" cards: Every finish counts (with the points table), You and your parties, Clean runs
  only, No seasons.

### Player profile (new `player.html?uuid=<uuid>`)

- Header: skin head from `https://mc-heads.net/avatar/<uuid-without-dashes>/128` (same as the Discord
  bot; fallback `MHF_Steve`), pixelated, purple border. Name, "#N in the Power Ranking - first run
  <date>", and a gold tag "⚡ Current Daily WR Holder" (Weekly/Monthly/Lifetime likewise, one tag per
  category held; holders come from the existing `/records` data).
- 4 stat cards: Points, Wins (#1 finishes), Top 10 finishes, Personal best (fastest verified run, any
  period).
- "Finishes" list with filter All / Daily / Weekly / Monthly: category, period, place, time, the other
  party members ("with A, B, C"), points earned. Newest first. Clicking a row opens that period on Fastest
  Runs.
- Side cards: Points by category; "Plays most with" (top 3 partners by number of verified runs together,
  with counts, names link to their profiles).
- Unknown uuid, or a player with no verified runs: a friendly empty state ("No runs yet"), not an error.
  Hidden or banned players: same empty state (do not reveal the flag).

## Backend (iq-runs) changes

All new routes are public, read-only, CORS-enabled for the site origins (add them to `CORS_PATHS`), cached
in memory, and respect the existing `RUNS_FLAGS` kill switch for the leaderboard. No new table.

1. **`GET /leaderboard` gains `date=YYYY-MM-DD`** (UTC-4 civil date). It selects the Daily/Weekly/Monthly
   period that contains that date. Absent = current period (today's behavior). Invalid, future, or
   `period=lifetime` with a date = 400. The response adds `periodStart` and `periodEnd` (epoch ms) and
   `closed` (boolean). The store query gets an upper bound (`untilMs`, exclusive) next to `sinceMs`.
   Closed periods can be cached longer (they only change on admin actions).
2. **`GET /power?kind=players|parties&offset=0&limit=50`** returns
   `{ generatedAt, total, entries: [{ rank, points, wins, top10, uuid, name }] }` for players, and for
   parties `{ rank, points, wins, top10, members: [{ uuid, name }] }`.
3. **`GET /player?uuid=<uuid>`** returns the profile: `uuid, name, rank, points, wins, top10, bestMs,
   firstRunAt, pointsByCategory {daily, weekly, monthly}, finishes [{ category, periodStart, place, ms,
   runId, members, points }], partners [{ uuid, name, runs }]`. Record-holder tags are read by the page
   from `/records`.
4. **When a period counts as closed:** only once its end is older than `RUNS_MAX_LATENESS_MS` plus a
   5-minute margin (so ~8 minutes after midnight UTC-4). Runs that end at 23:59 can still be verified by a
   late submission up to 3 minutes later; the grace window makes sure the period is scored once, with
   them, and does not change afterwards without an admin action. Every period since the first run scores
   normally, including a partial first week or month.
5. **Cache invalidation for points:** the cached ranking is keyed on (start of the most recently closed
   Daily period, latest `admin_log` id, count of finalized runs, max finalized id). Any change means the
   next request recomputes, which also covers admin commands that do not write `admin_log` (`sim-clear`,
   player deletion). A 10-minute TTL is the backstop. A single-flight guard (like `holders()` in
   `app.ts`) keeps concurrent misses to one query. `invalidateall` / `restoreall` rescore everything.
6. **Same rules everywhere:** points, `/power` and `/player` never include `sim-*` runs, even for
   admins, and all three return 503 when the leaderboard kill switch is off (admins too, unlike
   `/leaderboard`, since they have no admin view).

The live leaderboard keeps following `RUNS_LB_INCLUDE_UNVERIFIED` and `unique`. **Closed periods on
Fastest Runs always show only the best run of each party (owner's decision)**, so a profile's "#3 on
Dec 5" is the same #3 the board shows for Dec 5. They still follow `RUNS_LB_INCLUDE_UNVERIFIED`, like the
live board; only points use the always-verified rule. (When the launch sets it to 0, both match fully.)

### Banned players (owner's decision)

A banned player is blocked from the whole system, always, and so is every run they are in: the other
party members lose that run too (no board row, no points), including past runs if the ban comes later.
Hidden players keep today's behavior (silently left out). When a run is refused because of a ban, the
players are told why, in game:

- `POST /` (run submission): today a banned submitter gets `403 {error:"banned"}`. Add: if any party
  member in the payload is banned, answer `403 {error:"banned_member", names:[...]}` (current names of the
  banned members) and store nothing.
- Mod (`RunRecorder` / `RunsClient`): on these two answers, print one chat line (only once per run):
  - submitter banned: `§d§l[IQ] §r§cThis run won't count. You are blocked from the IQ leaderboard.`
  - member banned: `§d§l[IQ] §r§cThis run won't count. <Name> is blocked from the IQ leaderboard.`
    (several names joined with ", " and "and").
  Older mod versions keep failing silently; that is fine.
- This needs a new mod release in addition to iq-runs v11.

## Deploy and safety

- Ship as iq-runs v11 the same way as v10: tarball, folder swap, `iq-runs.prev` kept for rollback, DB
  backup first. Each step is a separate block for the owner with expected output and undo.
- If a migration turns out to be needed (only for an index), it must be additive (create index) so
  rollback to v10 keeps working.
- Site changes ship by the owner from `feat/leaderboard`.

## Left to the builder

- Exact SQL shape (window functions vs. CTEs), as long as results match the rules above and stay fast with
  the existing indexes (`002_leaderboard_idx.sql`) or one added index.
- How the profile list paginates if it gets long (simple "Show more" is fine).
- Loading and error states, mobile layout details, following the existing leaderboard.js patterns
  (`textContent` only, `?mock=1` sample data).

## Calls made by Claude (owner can override)

- Run-time ties keep today's rule (earlier run wins); the owner's "alphabetical" was read as applying to
  point ties.
- Past periods on Fastest Runs use the same verified/unique switches as the live board.
- Profiles are addressed by uuid, not name (names change).
- Hidden or banned players get the same empty profile as unknown ones.
- The ban message names the banned player, so the party knows why. Say if you prefer it without the name.
- Power Ranking page size 50 with "Show more".
- Names shown and sorted everywhere use the player's current name (`players.last_name`), not the name at
  the time of the run.
- Profile "Personal best" is the fastest verified run of the player in any period, top 10 or not, current
  period included. "First run" is the first verified run.
- A player with verified runs but 0 points shows "Unranked" instead of "#N in the Power Ranking".
- Period scoring waits ~8 minutes after the reset (grace window above) so late verifications are in.
- Existing site text that still uses "·" (index.html, leaderboard.js) is not part of this work unless the
  owner asks.
