# Handrail AI

An agent interface built accessibility-first — starting with blind and
screen-reader-using developers — so directing AI agents doesn't require
fighting a screen reader through dense terminal output.

Working name, not finalized. See the project plan (saved separately) for
full context, scope, and open items.

## Status

MVP build steps 2-3 in progress: bare-bones web shell + Claude Agent SDK
backend wired for a basic request/response loop. Not yet built: voice
input, the real plain-language status layer, risk-tiered confirmation,
undo, or testing with real screen-reader users.

## Structure

- `server/` — Express + Claude Agent SDK backend (`/api/message`)
- `client/` — Vite + React frontend (bare-bones shell, no styling yet)

## Run locally

1. `npm install` (installs both workspaces)
2. Copy `server/.env.example` to `server/.env` and set `ANTHROPIC_API_KEY`
3. `npm run dev:server` (in one terminal)
4. `npm run dev:client` (in another terminal)
5. Open http://localhost:5173
