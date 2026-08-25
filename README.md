# Handrail AI

An agent interface built accessibility-first — starting with blind and
screen-reader-using developers — so directing AI agents doesn't require
fighting a screen reader through dense terminal output.

Working name, not finalized. See the project plan (saved separately) for
full context, scope, and open items.

## Status

MVP build steps 2-7 done, refined per the accessibility spec:

- **Hold-to-talk voice** — hold the spacebar or the mic button to speak,
  release to send. Text stays an equal, always-available alternative.
- **Simultaneous text + spoken output** — every status line and reply is
  both in the conversation transcript (an ARIA live region, `role="log"`)
  and spoken aloud via the Web Speech API, narrated by default for every
  user. A self-report toggle ("I already use a screen reader") switches
  off the browser voice so it doesn't talk over NVDA/JAWS/VoiceOver — there's
  no reliable way for a page to auto-detect a screen reader, so this is an
  honest manual toggle, not a guess.
- **Risk-tiered confirmation** — real, wired via the Agent SDK's
  `canUseTool`. Read-only actions proceed silently; file writes and shell
  commands pause for an explicit yes/no with action-specific button wording
  ("Yes, save it" / "No, don't save", etc. — never generic
  "Confirm"/"Cancel"), plus a third "Tell me more" option that expands a
  plain-language explanation and re-presents the same choice.
- **One-step undo** — "Go back to before that change" restores the file
  touched by the most recent confirmed write/edit (or deletes it, if it
  didn't exist before). Bash commands aren't generically undoable, so no
  undo is offered for those.
- **"What's happening?" as a normal message** — not a separate control;
  typing or saying a status-check phrase at any time (even mid-task)
  answers instantly from the current task's state.
- Calm, non-technical visual style: no monospace, no terminal look, one
  quiet conversation thread.

Not yet built/validated: testing with real screen-reader users (the actual
next step), multi-task/session handling beyond a single in-memory task
store, and broader tool-risk classification beyond the current fixed-phrase
heuristics.

## Structure

- `server/` — Express + Claude Agent SDK backend.
  - `/api/message` kicks off a background task and returns immediately
  - `/api/tasks/:id` polls a task's status, pending confirmation, and result
  - `/api/tasks/:id/confirm` answers a pending yes/no/tell-me-more decision
  - `/api/tasks/:id/undo` reverts the task's last confirmed file change
  - `/api/status` answers "what's happening?" from current state, without
    starting new work
  - `riskClassifier.ts` — fixed-phrase mapping from tool calls to a risk
    tier + plain-language summary/detail
  - `taskStore.ts` — in-memory task state (single-process MVP store)
- `client/` — Vite + React frontend: hold-to-talk voice + text input, the
  conversation thread as one ARIA live region, simultaneous TTS narration,
  confirm/undo UI, calm accessible styling.

## Run locally

1. `npm install` (installs both workspaces)
2. Copy `server/.env.example` to `server/.env` and set `ANTHROPIC_API_KEY`
3. `npm run dev:server` (in one terminal)
4. `npm run dev:client` (in another terminal)
5. Open http://localhost:5173
