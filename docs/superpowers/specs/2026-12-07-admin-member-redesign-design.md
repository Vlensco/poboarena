# POBO ARENA — Admin (gaya C) & Member (gaya F) redesign

## Why
Admin panel today is one ~2,000-line page; the organizer gets lost. They want a ticketing-system feel:
pick an event, see everything about it (registrants, slots per position, teams, scores, points, photos).
Members need a reason to come back: a professional "player card" with points, rank and badges.

## Goals
- Admin layout C: dark left nav (Dashboard, Event, Member, Leaderboard, Scan QR, Pengaturan).
  Event page: event switcher dropdown in the title, vertical sub-menu:
  Ringkasan, Peserta, Tim & Jadwal, Skor, Klasemen, Check-in, Foto, Pengaturan event. Mobile: nav becomes bottom bar.
- Per-position quota (GK / BACK / MIDFIELD / FORWARD). Full position → new registrants go to waiting list (server-enforced).
- Auto team draw balanced per position; manual edit still possible (existing allocate + captain logic reused).
- Points: team standings per event (3/1/0, existing) + player points across events, recomputed from data:
  hadir (checked in) +3, win +3, draw +1, goal +2, assist +1, GK clean sheet +2, MVP +5. Values editable in Pengaturan.
- Photo upload per event (admin, multiple files, resized client-side), shown to admin and members.
- Member page F: player card (initials, name, position, points, rank, goals, assists, clean sheets, badges:
  MVP, attendance streak), tabs Profil / Tiket (QR, team) / Event / Peringkat / Foto.

## Non-goals
Cloud photo storage (local disk for now, flagged for hosting), seasons/monthly leaderboards, member-uploaded photos.

## Approaches
1. Patch the existing AdminPanel in place — rejected: the 2k-line file is the cause of the confusion.
2. **New admin shell + focused section components reusing PoboContext handlers and the MySQL APIs (chosen).**
3. Separate admin app/route tree with its own data layer — rejected: duplicates working sync/payment logic.

## Decisions
- Quota stored in event JSON as `roleQuota: Record<Position, number>`; maxOutfield/maxGk derived from it for old code.
- Player points computed server-side in one function from registrations + event data (matches/teams/player stats/mvp);
  config stored in a `settings` table (key `points`).
- Photos: `POST /api/admin/photos` saves to `uploads/<eventId>/`, served by `GET /api/photos/<file>`; URLs appended to event.galleryUrls.
- Match → player attribution: a player's team = the team in event.teams containing their registration id.

## Builder's calls
Visual details inside the agreed C/F mockups (spacing, icons), empty states, mobile breakpoints.
