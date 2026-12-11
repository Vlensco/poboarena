# Admin C + Member F Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 2k-line admin page with a layout-C organizer console, add per-position quotas, balanced team draw, cross-event player points, photo upload, and a layout-F member player card.

**Architecture:** Pure logic in `src/lib/teamDraw.ts` and `src/lib/points.ts` (tested with `node --test`, Node 26 strips TS). Server reads MySQL via existing `db()`/`listEvents`; new API routes for leaderboard, settings, photos. UI is new focused components under `src/components/admin/` and `src/components/member/`, wired through the existing `PoboContext` handlers (events still auto-sync to MySQL via the admin sync effect).

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, mysql2, qrcode, jsqr, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-07-admin-member-redesign-design.md`

## Global Constraints
- Points defaults: hadir 3, menang 3, seri 1, gol 2, assist 1, clean sheet (GK) 2, MVP 5; editable by admin.
- Positions: `GK | BACK | MIDFIELD | FORWARD`; labels GK / Belakang / Tengah / Depan.
- Colors: ink `#09090b`/`#18181b`, accent `#ed3237`; Indonesian copy.
- Public APIs never return email/WA of other members.
- Not a git repo: no commit steps; verify with `npx tsc --noEmit`, `node --test`, and `npm run build`.

## Review Focus
- Event without `roleQuota` (old events): quota falls back to maxOutfield/maxGk — test in Task 2 (`serverCapacity` fallback case).
- Odd team counts / fewer GKs than teams: draw must not drop players beyond capacity silently — test in Task 1.
- Match with `null` scores or status ≠ finished awards no win/draw/clean-sheet points — test in Task 3.
- Player removed (cancelled) after scoring: excluded from leaderboard — handled by query filter in Task 3.
- Photo upload with non-image or path-like eventId is rejected — validation in Task 4.

---

### Task 1: Balanced team draw + round-robin schedule

**Files:** Create `src/lib/teamDraw.ts`, `src/lib/teamDraw.test.ts`; Modify `src/context/PoboContext.tsx` (`handleGenerateTeams`).

**Interfaces — Produces:**
- `drawBalancedTeams(players: Player[], teamKeys: TeamKey[], maxPlayersPerTeam: number, maxGkPerTeam: number, rand?: () => number): { teams: Record<TeamKey, Team>; leftover: Player[] }`
- `roundRobinMatches(teamKeys: TeamKey[], startHour?: number, slotMinutes?: number): Match[]`

- [ ] Test: 4 teams, 4 GK + 12 BACK/MID/FWD (4 each) → every team has 1 GK and exactly one of each outfield position; 3 GK for 4 teams → one team gk null, no player lost; capacity 2 with 12 outfielders on 4 teams → `leftover.length === 4`.
- [ ] Test: `roundRobinMatches(['green','orange','red'])` → 3 matches, every pair once; 4 teams → 6.
- [ ] Implement: shuffle within each position, deal positions in order BACK, MIDFIELD, FORWARD with snake order across teams; extra GKs dealt as outfield.
- [ ] Use both in `handleGenerateTeams` (matches regenerated only when team count changes or no scores entered).
- [ ] `node --test src/lib/teamDraw.test.ts` passes; `npx tsc --noEmit` clean.

### Task 2: Per-position quota (server-enforced)

**Files:** Create `src/lib/capacity.ts`, `src/lib/capacity.test.ts`; Modify `src/types.ts` (`MatchdayEvent.roleQuota?: Record<Position, number>`, `mvpPlayerId?: string`), `src/lib/repo.ts` (`ensureRegistration`).

**Interfaces — Produces:** `serverCapacity(evt: MatchdayEvent, counts: Record<Position, number>, position: Position): boolean` (true = full).

- [ ] Test: roleQuota {GK:4,BACK:12,MIDFIELD:12,FORWARD:12}, MIDFIELD count 12 → full for MIDFIELD, not for BACK; no roleQuota → old maxOutfield/maxGk rule; non-football → total vs maxParticipants.
- [ ] `ensureRegistration` counts confirmed per position and calls `serverCapacity`.

### Task 3: Player points + leaderboard + settings

**Files:** Create `src/lib/points.ts`, `src/lib/points.test.ts`, `src/app/api/leaderboard/route.ts`, `src/app/api/settings/route.ts`; Modify `src/lib/db.ts` (table `settings(k VARCHAR(40) PK, v JSON)`), `src/lib/repo.ts` (`getMemberState` adds `stats`), `src/types.ts` (`PointsConfig`, `PlayerStats`, `MemberState.stats`).

**Interfaces — Produces:**
- `DEFAULT_POINTS: PointsConfig = { attend:3, win:3, draw:1, goal:2, assist:1, cleanSheet:2, mvp:5 }`
- `computePlayerStats(events: MatchdayEvent[], regs: {regId:number; memberId:number; eventId:string; checkedIn:boolean; position:Position}[], cfg: PointsConfig): Map<number, PlayerStats>` where `PlayerStats = { memberId, points, events, attended, wins, draws, goals, assists, cleanSheets, mvps, streak }`
- `GET /api/leaderboard` → `{ ok, rows: { rank, memberId, name, position, ...PlayerStats }[] }` (no email/WA)
- `GET/POST /api/settings` → points config (POST admin only)

- [ ] Tests: finished 2–0 win gives team players win+3 and GK cleanSheet+2; upcoming/null-score match gives nothing; goals/assists from player data; MVP +5; attended +3 only when checked in; streak counts consecutive attended events by event date order.
- [ ] Leaderboard joins confirmed/waiting registrations + members; rank by points desc then goals.

### Task 4: Photo upload

**Files:** Create `src/app/api/admin/photos/route.ts` (POST multipart `eventId` + `files[]`, DELETE `?url=`), `src/app/api/photos/[...path]/route.ts` (GET); store under `<cwd>/uploads/<eventId>/<random>.jpg`.

- [ ] eventId must match `/^[a-zA-Z0-9_-]{1,64}$/`, files must be `image/*`, ≤ 8 MB; served path must resolve inside `uploads/`.
- [ ] Client resizes to max 1600px JPEG 0.82 before upload; URLs appended to `event.galleryUrls` via `handleUpdateEvent`.

### Task 5: Admin shell (layout C)

**Files:** Create `src/components/admin/AdminShell.tsx` (left nav, mobile bottom bar), `admin/AdminDashboard.tsx`, `admin/EventWorkspace.tsx` (switcher + sub-menu), `admin/EventOverview.tsx`, `admin/EventParticipants.tsx`, `admin/EventTeams.tsx`, `admin/EventScores.tsx`, `admin/EventPhotos.tsx`, `admin/EventSettings.tsx` (also "Buat Event"), `admin/MembersPanel.tsx`, `admin/LeaderboardPanel.tsx`, `admin/PointsSettings.tsx`; Modify `src/views/AdminPage.tsx` to render `AdminShell`; `CheckinScanner` accepts optional `eventId` prop; delete `src/components/AdminPanel.tsx`.

- [ ] Nav: Dashboard, Event, Member, Leaderboard, Scan QR, Rekap (existing `AdminRecap`), Pengaturan.
- [ ] Event sub-menu: Ringkasan, Peserta, Tim & Jadwal, Skor, Klasemen (`StandingsTab` + `StatsTab`), Check-in, Foto, Pengaturan.
- [ ] Peserta actions use `handleRemoveConfirmed/handleRemoveWaiting/handlePromoteWaiting` with player ids `reg-<id>`.
- [ ] Skor: score inputs + status per match, goals/assists per player (`handleUpdatePlayerStats`), MVP select (`event.mvpPlayerId`).
- [ ] `npm run build` passes; admin flows checked in browser.

### Task 6: Member page (layout F)

**Files:** Create `src/components/member/MemberHome.tsx` (tabs Profil / Tiket / Event / Peringkat / Foto); Modify `src/views/UserPage.tsx` to render it; delete `src/components/UserDashboard.tsx` if unused.

- [ ] Profil: player card (initials, name, position, points, rank, goals, assists, clean sheets, events) + badges (MVP count, attendance streak ≥3).
- [ ] Tiket: `TicketQr` per ticket + team name/captain from event teams; Event: open events with Daftar (`triggerEventJoin`); Peringkat: `/api/leaderboard` with own row highlighted; Foto: galleries of joined events.
- [ ] `npm run build` passes; checked in browser on mobile width.
