# Handrail AI

An agent interface built accessibility-first — starting with blind and
screen-reader-using developers — so directing AI agents doesn't require
fighting a screen reader through dense terminal output.

Working name, not finalized. See the project plan (saved separately) for
full context, scope, and open items.

## Status

MVP build steps 2-5 done: conversational text/voice input, an Agent SDK
backend that runs turns in the background (not blocking request/response),
live status polling, and a global "what's happening?" interrupt that
answers instantly from whatever's already known — even while a task is
still running. Not yet built: risk-tiered confirmation, undo, or testing
with real screen-reader users.

## Structure

- `server/` — Express + Claude Agent SDK backend. `/api/message` kicks off
  a background task and returns immediately; `/api/tasks/:id` polls it;
  `/api/status` answers "what's happening?" from the current task's
  accumulated state without starting new work.
- `client/` — Vite + React frontend: text/voice input, a global
  "What's happening?" control (button or Alt+Shift+S from anywhere on the
  page), ARIA live region for status, basic accessible styling.

## Run locally

1. `npm install` (installs both workspaces)
2. Copy `server/.env.example` to `server/.env` and set `ANTHROPIC_API_KEY`
3. `npm run dev:server` (in one terminal)
4. `npm run dev:client` (in another terminal)
5. Open http://localhost:5173
