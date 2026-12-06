# Leaderboard History, Power Ranking and Player Profiles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Past Daily/Weekly/Monthly boards, a lifetime Power Ranking (players and parties), player profiles on kuudra.net, and an in-game message when a run is refused because of a banned player.

**Architecture:** iq-runs gets a pure scoring module (`src/power.ts`) fed by one store query of every eligible verified run, cached in memory behind a version key and exposed by `GET /power` and `GET /player`. `GET /leaderboard` learns `date=YYYY-MM-DD` for closed periods. The static site gets a shared nav dropdown, a reworked Fastest Runs page, and two new pages. The mod learns two 403 reasons.

**Tech Stack:** iq-runs: Node 22, TypeScript, Fastify 5, pg, node:test (`npm test`). Mod: Fabric 26.3, Java 25, Gradle JavaExec tests. Site: static HTML/CSS/vanilla JS.

**Spec:** `docs/superpowers/specs/2026-12-06-leaderboard-history-power-ranking-design.md` (same repo as this plan). Mockups: `docs/superpowers/specs/mockups/`.

## Global Constraints

- Paths: iq-runs = `C:\Users\samue\Desktop\IQ\SUPPORTER\IQ Supporter 26.3\IQ Supporter 26.3\IQ Supporter 26.3\vps\iq-runs`; mod = the parent of `vps`; site = `C:\Users\samue\Downloads\iq-repos\iq-landing-page`.
- iq-runs and the mod are NOT git repositories: never `git init` them; their "commit" step is "tests green, note the change in the ledger". The site commits on `feat/leaderboard` only; never push.
- Never touch the VPS. Deploy steps are written for the owner (Task 15).
- All player-facing text in English, humanized. Never "—" or "·" in new text; use a plain "-".
- Periods are UTC-4 (Hypixel time, no DST): Daily 00:00, Weekly Monday 00:00, Monthly 1st 00:00 (`src/periods.ts`).
- Points: place p (1-10) earns `base * (11 - p) / 10`, base Daily 10, Weekly 100, Monthly 3000, Lifetime 0.
- Points count only VERIFIED runs, only closed periods, best run per party per period, top 10 parties per period. A player earns from every party of theirs in a period's top 10.
- Eligible run (points and history): not invalidated, `official_ms` and `official_submission_id` set, server not `dryrun-` or `sim-`, no member banned or hidden.
- A period is closed once `periodEnd + maxLatenessMs + 5 min <= now`.
- Run order: `official_ms` asc, `ended_at` asc, id asc. Point ties: name A-Z case-insensitive (players: current `players.last_name`; parties: member current names sorted case-insensitively, joined ", ").
- Closed periods on `/leaderboard` always use best run per party; they keep following `RUNS_LB_INCLUDE_UNVERIFIED`.
- `/power` and `/player` never include `sim-` runs and return 503 `{error:"disabled"}` when `cfg.flags.leaderboardEnabled` is false, admins included.
- Ban messages (exact): `§d§l[IQ] §r§cThis run won't count. You are blocked from the IQ leaderboard.` and `§d§l[IQ] §r§cThis run won't count. <Names> is blocked from the IQ leaderboard.` (Names joined "A", "A and B", "A, B and C"; use "are" for two or more names.)
- Site API base: `https://license.kuudra.net/api/v1/runs`. All API strings into the DOM via `textContent` only. Every page supports `?mock=1`.
- Skin heads: `https://mc-heads.net/avatar/<uuid without dashes>/128`, fallback `https://mc-heads.net/avatar/MHF_Steve/128`.

## Review Focus

1. A run ending 23:59:30 UTC-4 that becomes VERIFIED at 00:02 counts for that day, and the day's points never change afterwards without an admin action (Task 4 test `late verification inside grace`).
2. One player in two different parties in the same day's top 10 gets both point amounts and appears once in Players (Task 4 test `player scores with two parties`).
3. Banning a player later removes the whole party's runs from points on the next request, because `ban` writes `admin_log` and the version key changes (Task 6 test `ban invalidates cache`).
4. `date` edge cases: today is the open period (`closed:false`), a future date is 400, `2026-12-01` monthly is December, a Sunday weekly date is the week starting the previous Monday (Task 1 and Task 3 tests).
5. A name with HTML in it (`<img src=x>`) renders as text on every site page (Tasks 12-14, mock data includes one).

---

## iq-runs

### Task 1: Period bounds by date

**Files:**
- Modify: `src/periods.ts`
- Test: `test/periods.test.ts`

**Interfaces:**
- Produces: `periodEnd(period: Exclude<Period,"lifetime">, startMs: number): number` (start of the next period); `periodForDate(period: Exclude<Period,"lifetime">, date: string): { start: number; end: number } | null` (null when `date` is not a valid `YYYY-MM-DD` civil date); `civilDate(ms: number): string` (UTC-4 `YYYY-MM-DD`).

- [ ] **Step 1: Write failing tests**

```ts
test("periodForDate daily", () => {
    const r = periodForDate("daily", "2026-12-05")!;
    assert.equal(r.start, Date.UTC(2026, 11, 5, 4));
    assert.equal(r.end, Date.UTC(2026, 11, 6, 4));
});
test("periodForDate weekly: Sunday belongs to the week starting the previous Monday", () => {
    const r = periodForDate("weekly", "2026-12-06")!; // Sunday
    assert.equal(r.start, Date.UTC(2026, 10, 30, 4));
    assert.equal(r.end, Date.UTC(2026, 11, 7, 4));
});
test("periodForDate monthly", () => {
    const r = periodForDate("monthly", "2026-12-01")!;
    assert.equal(r.start, Date.UTC(2026, 11, 1, 4));
    assert.equal(r.end, Date.UTC(2027, 0, 1, 4));
});
test("periodForDate rejects bad dates", () => {
    for (const d of ["2026-13-01", "2026-02-30", "26-12-01", "2026-12-1", "x"]) assert.equal(periodForDate("daily", d), null);
});
test("civilDate is UTC-4", () => {
    assert.equal(civilDate(Date.UTC(2026, 11, 6, 3, 59)), "2026-12-05");
    assert.equal(civilDate(Date.UTC(2026, 11, 6, 4, 0)), "2026-12-06");
});
```

- [ ] **Step 2: Run `npm test`, expect FAIL (functions not exported).**
- [ ] **Step 3: Implement** using the existing `parts`/`localMidnight` helpers; `periodForDate` = `periodStart(period, localMidnight(y,m,d))` then `periodEnd`. Validate the date by round-tripping `Date.UTC(y, m-1, d)`.
- [ ] **Step 4: Run `npm test`, expect PASS (all previous tests too).**

### Task 2: Leaderboard upper bound

**Files:**
- Modify: `src/store.ts` (`LeaderboardQuery`, `MemoryStore.leaderboard`), `src/store-pg.ts` (`leaderboard`), every caller (`app.ts`, `records.ts`) passing `untilMs: null`
- Test: `test/store.test.ts`

**Interfaces:**
- Produces: `LeaderboardQuery.untilMs: number | null` (exclusive upper bound on `ended_at`; null = none).

- [ ] **Step 1: Failing test** `leaderboard respects untilMs`: three VERIFIED runs ended at t-3h, t-2h, t-1h; `untilMs = t-90min` returns only the first two, ordered by time.
- [ ] **Step 2: `npm test` FAIL.**
- [ ] **Step 3: Implement**: MemoryStore filter `endedAt < untilMs`; PG adds `and ($6::bigint is null or r.ended_at < $6::bigint)`.
- [ ] **Step 4: `npm test` PASS.**

### Task 3: `GET /leaderboard?date=`

**Files:**
- Modify: `src/app.ts` (leaderboard route)
- Test: `test/app.test.ts`

**Interfaces:**
- Consumes: Task 1 `periodForDate`, `periodEnd`, `civilDate`; Task 2 `untilMs`.
- Produces: response adds `periodStart: number | null`, `periodEnd: number | null`, `closed: boolean`. Lifetime: both null, `closed:false`.

Rules: `date` absent = current period (unchanged behavior). `date` with `period=lifetime`, malformed, or after `civilDate(now)` = 400 `{error:"bad request"}`. When the selected period is closed (Global Constraints rule), force `onePerParty = true` and ignore `unique`. Cache key adds the date; closed-period entries live 5 min instead of 30 s.

- [ ] **Step 1: Failing tests**: `date for a past day returns that day only` (runs on two days, ask the older day: only its runs, `closed:true`, periodStart/End correct); `closed period keeps one run per party even with unique=0`; `date today is the open period` (`closed:false`); `future date, lifetime with date, bad date are 400`.
- [ ] **Step 2: `npm test` FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: `npm test` PASS.**

### Task 4: Pure scoring

**Files:**
- Create: `src/power.ts`
- Test: `test/power.test.ts`

**Interfaces:**
- Consumes: `periodStart`, `periodEnd` (Task 1).
- Produces:

```ts
export type ScoringRun = { runId: number; partyKey: string; officialMs: number; endedAt: number; memberUuids: string[] };
export type ScoredCategory = "daily" | "weekly" | "monthly";
export const BASE_POINTS: Record<ScoredCategory, number>; // 10, 100, 3000
export function pointsFor(category: ScoredCategory, place: number): number;
export type Finish = { category: ScoredCategory; periodStart: number; place: number; runId: number; ms: number; partyKey: string; memberUuids: string[]; points: number };
export function finishes(runs: ScoringRun[], nowMs: number, graceMs: number): Finish[];
export type Standing = { points: number; wins: number; top10: number };
export type PowerTable = {
    players: Map<string, Standing>;          // uuid -> totals
    parties: Map<string, Standing & { memberUuids: string[] }>; // partyKey -> totals
    finishesByPlayer: Map<string, Finish[]>; // newest first
};
export function tabulate(f: Finish[]): PowerTable;
```

`finishes` groups runs by (category, periodStart), skips periods where `periodEnd + graceMs > nowMs`, keeps each party's best run (run order rule), takes the first 10 and assigns place 1-10.

- [ ] **Step 1: Failing tests**:
  - `pointsFor` table: daily 1→10, 10→1; weekly 1→100, 10→10; monthly 1→3000, 3→2400, 10→300.
  - `open period scores nothing`: runs only today → `finishes` empty.
  - `best run per party`: one party with 3 runs in a day → one finish, its fastest.
  - `top 10 only`: 12 parties → places 1..10, parties 11 and 12 absent.
  - `late verification inside grace`: run ended 23:59:30, now = end of day + 2 min, grace = 8 min → no finish; now = end + 9 min → finish present.
  - `player scores with two parties`: player P in party X (#1) and party Y (#3) the same day → P points 10 + 8, wins 1, top10 2; P is one key in `players`.
  - `a run counts for daily, weekly and monthly`: one run alone in a closed month → 3 finishes, P points 10 + 100 + 3000.
  - `time tie goes to earlier endedAt`.
- [ ] **Step 2: `npm test` FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: `npm test` PASS.**

### Task 5: Store queries for scoring and bans

**Files:**
- Modify: `src/store.ts` (interface + MemoryStore), `src/store-pg.ts`
- Test: `test/store.test.ts`

**Interfaces:**
- Produces:
  - `scoringRuns(): Promise<ScoringRun[]>`: VERIFIED + eligible (Global Constraints), `sim-` always excluded.
  - `playerNames(uuids: string[]): Promise<Map<string, string>>`: current `last_name` (empty names left out).
  - `bannedAmong(uuids: string[]): Promise<{ uuid: string; name: string }[]>`.
  - `scoringVersion(): Promise<string>`: `"<max admin_log id>|<count of finalized runs>|<max finalized run id>"` (0 for empty).
  - `isListedPlayer(uuid): Promise<boolean>`: exists and not hidden and not banned.

- [ ] **Step 1: Failing tests** for each: `scoringRuns` excludes UNVERIFIED, invalidated, `sim-`, `dryrun-`, and runs with a hidden or banned member; `bannedAmong` returns only banned; `scoringVersion` changes after `logAdmin` and after `finalizeRun`.
- [ ] **Step 2: `npm test` FAIL.**
- [ ] **Step 3: Implement** (PG: `scoringRuns` = one query over `runs` joined with `array_agg(run_members.uuid order by position)`, same filters as `leaderboard`).
- [ ] **Step 4: `npm test` PASS.**

### Task 6: Power service with cache

**Files:**
- Create: `src/power-service.ts`
- Test: `test/power-service.test.ts`

**Interfaces:**
- Consumes: Task 4, Task 5.
- Produces: `class PowerService { constructor(store: Store, cfg: Config, now: () => number); get(): Promise<PowerSnapshot> }` with
  `PowerSnapshot = { generatedAt; table: PowerTable; runs: ScoringRun[]; names: Map<string,string>; players: RankedPlayer[]; parties: RankedParty[] }`, `RankedPlayer = { rank; uuid; name; points; wins; top10 }` (only points > 0, sorted points desc then name), `RankedParty = { rank; members: {uuid; name}[]; points; wins; top10 }`.
  Grace = `cfg.maxLatenessMs + 300_000`. Cache key = `scoringVersion()` + start of the latest closed Daily period; 10 min TTL backstop; single flight.

- [ ] **Step 1: Failing tests**: `ranks and alphabetical ties`; `ban invalidates cache` (get, `setPlayerFlag(banned)` + `logAdmin("ban")`, get again: the party's points are gone); `single flight` (two concurrent `get()` call `scoringRuns` once).
- [ ] **Step 2: FAIL. Step 3: Implement. Step 4: PASS.**

### Task 7: `GET /power` and `GET /player`

**Files:**
- Modify: `src/app.ts` (routes, `CORS_PATHS` adds `/power`, `/player`; `AppDeps` or internal `new PowerService`)
- Test: `test/app.test.ts`

**Interfaces:**
- `GET /power?kind=players|parties&offset=0&limit=50` (limit 1-50, offset 0-10000) → `{ generatedAt, total, entries }`, entries as in `RankedPlayer` / `RankedParty`.
- `GET /player?uuid=<uuid, dashes optional>` → 404 `{error:"not found"}` when `!isListedPlayer` or no eligible verified run; else `{ uuid, name, rank (null = unranked), points, wins, top10, bestMs, firstRunAt, pointsByCategory: {daily, weekly, monthly}, finishes: [{ category, periodStart, place, ms, runId, points, members: [{uuid, name}] }] (newest first, max 200), partners: [{ uuid, name, runs }] (top 3 by shared eligible verified runs, ties by name) }`.
- Both: 400 on bad params, 503 when disabled.

- [ ] **Step 1: Failing tests**: shapes above with a seeded MemoryStore; `player not found for hidden, banned, unknown` (all 404 same body); `unranked player has rank null`; `disabled returns 503 even for admin`; CORS header present for an allowed origin.
- [ ] **Step 2: FAIL. Step 3: Implement. Step 4: PASS.**

### Task 8: Refuse runs with a banned member

**Files:**
- Modify: `src/app.ts` (`POST /`)
- Test: `test/app.test.ts`

After the payload parses and passes the reserved-name check, call `bannedAmong(party uuids)`; if non-empty answer `403 { error: "banned_member", names }` (store name, payload name when the store name is empty) and store nothing. Existing `403 {error:"banned"}` for a banned submitter stays.

- [ ] **Step 1: Failing tests**: `party with a banned member is refused with names`; `nothing stored` (`runsByStatus` empty); `banned submitter still gets error banned`.
- [ ] **Step 2: FAIL. Step 3: Implement. Step 4: PASS.**

## Mod

### Task 9: Ban reasons in game

**Files:**
- Modify: `src/client/java/net/iqaddons/mod/runs/RunsText.java`, `RunsClient.java` (submit keeps the 403 body), `RunRecorder.java` (prints)
- Test: `src/gametest/java/net/iqaddons/mod/test/RunsTextTest.java` (run with the existing task that runs it; check `build.gradle`)

**Interfaces:**
- `RunsClient.SubmitResult` gains `BLOCKED` ; the future completes with a new `record Submit(SubmitResult result, String message)` where `message` is null except for BLOCKED.
- `RunsText.blockedMessage(int status, JsonObject body): String` (null when not a ban answer) and `RunsText.joinNames(List<String>): String`.

- [ ] **Step 1: Failing tests**: `blockedMessage(403, {error:"banned"})` = the "You are blocked" line; `{error:"banned_member", names:["Bubes"]}` = "...Bubes is blocked..."; two names = "A and B are blocked"; three = "A, B and C are blocked"; `{error:"license"}` = null.
- [ ] **Step 2: Run** `.\gradlew.bat build testRunHover testRecordAnnounce testRunPayload testNickStyles` plus the RunsTextTest task, expect FAIL.
- [ ] **Step 3: Implement**; `RunRecorder` prints the message with `MessageUtil.sendFormattedMessage` once per run, regardless of `showSubmitToast`.
- [ ] **Step 4: Same command, PASS.** Copy the jar as usual (`build/libs/iq-1.0.8+mc26.3-obf.jar` → instance mods, `.bak-*` backup).

## Site (`feat/leaderboard`)

### Task 10: Shared nav dropdown and footer

**Files:**
- Modify: `assets/css/styles.css`, `assets/js/scripts.js`, `index.html`, `leaderboard.html`

Copy the `.lbs`, `.lbs-btn`, `.lbs-menu` look from `docs/superpowers/specs/mockups/leaderboard-and-power-ranking.html` (no bolt icon, no descriptions, both entries with the NEW badge). Opens on click and on hover (desktop), closes on outside click and Escape; `aria-expanded` on the button. Remove the old plain Leaderboard nav link. Footer links: Fastest Runs (`leaderboard.html`), Power Ranking (`power-ranking.html`).

- [ ] **Step 1:** Implement on both pages.
- [ ] **Step 2: Verify** in the browser pane (local static server): menu opens/closes by click, hover, Escape; links go to the right pages; mobile width 375 keeps the nav usable.
- [ ] **Step 3: Commit** `feat: Leaderboards dropdown in the nav`.

### Task 11: Fastest Runs history

**Files:**
- Modify: `leaderboard.html`, `assets/js/leaderboard.js`, `assets/css/styles.css`

Title "Fastest Infernal Kuudra Run", intro and four "How it works" cards copied from the mockup. Stepper (`.lb-hist`) next to the tabs, hidden on Lifetime: ◀ = previous period, ▶ = next (disabled on the current one). Label: "Today" / "This week" / "This month" for the open period, else "Dec 5, 2026", "Nov 23 - Nov 29", "November 2026"; small line under it: date and "resets in Xh" when open. State in the URL (`?period=daily&date=2026-12-05`, `history.replaceState`), read on load. Date math in UTC-4 like `src/periods.ts`. Player names in rows link to `player.html?uuid=<uuid>`. Mock mode answers `date` too.

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** with `?mock=1`: step back 3 days and forward, switch category keeps sensible date, reload keeps the period, Lifetime hides the stepper, a name opens the profile URL, HTML in a mock name shows as text.
- [ ] **Step 3: Commit** `feat: browse past leaderboards`.

### Task 12: Power Ranking page

**Files:**
- Create: `power-ranking.html`, `assets/js/power-ranking.js`
- Modify: `assets/css/styles.css`

Layout and copy from the mockup (Players / Parties tabs, gold #1 row, wins, top 10, points with thousands separator, "How it works" cards with the points table). Top 50 then "Show more" (offset). Tab in the URL (`?tab=parties`). Names link to profiles.

- [ ] **Step 1:** Implement. **Step 2: Verify** with `?mock=1` (both tabs, Show more, links, HTML name as text). **Step 3: Commit** `feat: Power Ranking page`.

### Task 13: Player profile page

**Files:**
- Create: `player.html`, `assets/js/player.js`
- Modify: `assets/css/styles.css`

Layout from `mockups/player-profile.html`: skin head (fallback Steve on `error`), name, "#N in the Power Ranking - first run <MMM d, yyyy>" or "Unranked - first run ...", one gold "⚡ Current <Category> WR Holder" tag per category held (from `GET /records`), 4 stat cards, Finishes with All/Daily/Weekly/Monthly filter (row click → `leaderboard.html?period=<c>&date=<civil date of periodStart>`), Points by category, Plays most with. 404 → "No runs yet" empty state. Missing/invalid `uuid` param → same empty state.

- [ ] **Step 1:** Implement. **Step 2: Verify** with `?mock=1` and a 404 mock (`?mock=1&empty=1`). **Step 3: Commit** `feat: player profile page`.

### Task 14: Copy pass

- [ ] **Step 1:** `grep -n "—\|·"` over the new and changed files (`leaderboard.html`, `power-ranking.html`, `player.html`, the three JS files): no hits in player-facing strings. Existing untouched text stays as is.
- [ ] **Step 2: Commit** if anything changed.

## Release (owner runs it)

### Task 15: Deploy notes for v11

**Files:**
- Modify: `vps/iq-runs/DEPLOY.md` (or README section used for v10)

Write the v11 steps in the same style as v10: build tarball `iq-runs-deploy-v11.tar.gz`, DB backup to `/root/bk-v11`, folder swap keeping `iq-runs.prev` (= v10), restart, health check, then smoke checks with expected output: `curl -s .../power?kind=players&limit=3`, `curl -s ".../leaderboard?period=daily&date=<yesterday>"`, a `/player?uuid=` for a known player. Undo block: swap back to `iq-runs.prev` and restart. No migration in v11.

- [ ] **Step 1:** Write it. **Step 2:** Final `npm test` green, record the test count.
