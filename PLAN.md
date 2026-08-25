# Handrail AI — Project Plan

Working name: Handrail AI. Draft as of August 2026, revised 2026-08-25 after competitive research (see **Competitive landscape**, new section below — this materially changed the Problem and Why us sections from the original draft). Trademark/domain availability not yet verified — check before any public/official use.

## One-line description

An agent interface built so that directing AI to do real technical work never requires knowing what a terminal, a tool, or a command-line flag is — proven first against the hardest case, blind and screen-reader-using developers, because they have zero tolerance for a bad interface.

## The edge (read this first — it's the thing that changed)

**The edge is not "we made an AI coding tool screen-reader compatible."** As of this revision, Anthropic has already shipped that — an official `--ax-screen-reader` mode in Claude Code (v2.1.181+) that makes its terminal output linear, labeled, and navigable by NVDA/JAWS/VoiceOver, plus live announcements in the VS Code extension (v2.1.236+). A small community ecosystem (claude-a11y, ClaudeSpeak) layers TTS and reformatting on top of that. See **Competitive landscape** for detail. That specific claim — "no current agent tool can be used by a screen reader at all" — is no longer true and should not be used in outreach or a pitch.

**The edge that survives this**: every one of those solutions still assumes the user is already a developer who knows what Claude Code is, what a terminal is, what `--ax-screen-reader` means, and what a "tool" or a "permission prompt" is. They make an existing developer tool *technically navigable*. They do not make it *plain-language*, *risk-explained*, *voice-first*, *undoable in one step*, or usable by someone who has never coded and never will need to know what a terminal is.

**The product to build is not "accessible Claude Code."** It's: a way for someone who has never touched a terminal or written a line of code to safely tell AI to do real technical work, entirely in plain language, the whole way through — no tool names, no jargon, no CLI. Blind, screen-reader-using developers remain the right *first* test group — not because they're the whole market, but because they have the least patience for a bad interface, so a design that survives them tends to work for everyone easier than them too. They're the proving ground, not the ceiling. This matches the plan's own original long-term vision (below) — it just needed to be the headline claim from day one instead of an eventual expansion.

## The problem (revised)

Every current agent tool was built for a sighted, technically fluent developer first, with accessibility retrofitted after — that part of the original framing still holds, and Anthropic's own fix proves it: screen-reader mode is opt-in, added later, off by default, and (per its own documentation) does not turn on automatically even when a screen reader is detected running.

What's no longer accurate: the claim that a screen reader literally cannot be used with these tools at all. It can, now, if you know to turn the mode on and you're already comfortable with a CLI. What remains true and unaddressed by anyone found in research: these tools are still built entirely in developer vocabulary (tool names, "Permission Required," numbered menus, typed y/n), have no risk-tiered plain-language confirmation, no voice input, no one-step undo, and do nothing at all for someone who was never going to use a terminal in the first place — disabled or not.

Roughly 1 in 4 adults across the US/EU/UK live with a disability, and people with disabilities are markedly less confident using digital tools than people without (62% vs. 81%) — not because of ability, but because interfaces assume a user profile that excludes them. That statistic, and the underlying gap, still holds; it's just a broader gap than "screen readers can't parse a terminal."

## Competitive landscape (new — researched 2026-08-25)

Before applying anywhere or pitching this, know this cold:

- **Claude Code official screen reader mode** (`--ax-screen-reader` flag, Claude Code v2.1.181+; live VS Code transcript announcements in v2.1.236+). Docs: https://code.claude.com/docs/en/accessibility. Replaces the redrawing terminal UI with flat, labeled, linear text (`you:`, `claude:`, `tool:`, `error:`, `Permission Required:`), turns permission prompts and pickers into numbered/typed-answer lists instead of arrow-key menus, rings a terminal bell when Claude needs input or finishes. Explicitly does **not** auto-detect an active screen reader (same limitation we hit); is opt-in via flag/env var/setting; remains entirely CLI/developer-vocabulary based; has no voice input, no risk-tiered wording, no undo.
- **[claude-a11y](https://github.com/JacquelineDMcGraw/claude-a11y)** — Chrome extension / VS Code extension / CLI wrapper that reformats Claude Code's tool output into concise screen-reader-friendly summaries, with optional TTS and earcons. Built specifically because the upstream issues requesting this ([#11002](https://github.com/anthropics/claude-code/issues/11002), referenced #15509) hadn't been solved yet at the time.
- **[ClaudeSpeak](https://theideaplace.net/claudespeak-having-claude-code-read-its-replies-through-your-screen-reader/)** — routes Claude's replies through JAWS's COM interface / NVDA's controller client library, so replies play in the user's own already-configured screen-reader voice, rate, and punctuation level, and their normal silence key interrupts it like any other screen-reader speech. Notably a more elegant answer to the double-voice problem than a manual toggle (our current approach) — worth studying and possibly adopting the same technique if we ever ship a desktop/CLI surface.
- **claude-sonar** — another screen-reader accessibility plugin for Claude Code (found, not yet reviewed in depth).
- **[Community-Access/accessibility-agents](https://github.com/Community-Access/accessibility-agents)** — different angle: agents that enforce WCAG 2.2 AA on code *generated by* AI coding tools, not on the tool's own interface. Adjacent, not a direct competitor.
- **Academic validation**: a CHI 2026 paper, *["Programmers Who Use Screen Readers in the Vibe Coding Era"](https://dl.acm.org/doi/full/10.1145/3772318.3790726)*, studied 16 blind/low-vision programmers using AI coding tools — found real benefit but also that participants struggled to convey intent, interpret AI output, and maintain situational awareness across multiple views; audio cues were often unclear or distracting. This is independent validation that the deeper interaction-design problem (not just raw technical navigability) is real and unsolved, which is exactly the layer Handrail is aimed at.
- **Microsoft Research** has also published on this exact intersection (AI assistants + blind/low-vision developers) — relevant both as prior art and as direct context for the founder-market-fit story, given the co-founder's father's employment there.

Action item: revisit this landscape again closer to any outreach or funding conversation — this space is moving fast (Anthropic's own fix shipped within the current build window of this project) and stale competitive knowledge here is a real risk.

## Who this is for (in order)

1. Primary, MVP focus: Legally blind / screen-reader-using developers who already use AI coding tools and are actively frustrated by them — now including frustration with the gap between "technically navigable" (which Claude Code's own mode now provides) and "actually plain-language and safe," not just "can I use it at all." Small, findable, vocal, technically sophisticated enough to give sharp feedback fast.
2. Next: Motor-impaired / RSI-affected users who need voice-first interaction without learning a command grammar.
3. Later: Non-technical users (caregivers, older adults, domain experts) who have real work but no coding background at all — this tier is now closer to the real headline claim than the original draft treated it.

## What we are NOT building (yet)

- Not a new agent orchestration engine — build on the Claude Agent SDK and MCP, don't reinvent it
- Not a general accessibility platform for all software — narrow to agent/coding interaction first
- Not targeting sighted power-users as the initial audience, even though the design should benefit them eventually
- Not building multi-agent visual orchestration, live handoff, or caregiver features in v1 — these are v2+

## The core bet (why this can work — revised)

The original bet was "nobody is optimizing for a screen-reader-first agent experience." That bet is now partly resolved — Anthropic is investing here, visibly and recently. The revised bet: **nobody is optimizing for a zero-technical-knowledge agent experience** — one where the user never needs to know what a terminal, a tool, or a permission prompt even is, regardless of disability status. Screen-reader technical navigability is being commoditized by the platform itself; plain-language, risk-aware, voice-first interaction for non-developers is not, and there's no evidence anyone with more resources is prioritizing it yet. The moat is still not the technology (everyone builds on the same frontier models, including Anthropic's own accessibility team) — it's the interface/translation judgment plus trust built with a community that's slow for a larger competitor to copy, same as the original draft said.

## MVP scope (three things, nothing else — unchanged, now built and verified)

1. **Conversational entry point** — voice or text, plain language in, zero command syntax to learn. *(Built: hold-to-talk voice + text, verified live.)*
2. **Plain-language, prioritized status stream** — replaces raw log/tool output with a running, screen-reader-friendly summary. *(Built: fixed-phrase translation layer, ARIA live region + simultaneous TTS narration, verified live.)*
3. **Risk-tiered confirmation + instant undo** — read-only actions proceed silently; edits get a light confirm; destructive/irreversible actions get an explicit, unambiguous confirm, with action-specific wording and a "tell me more" option; one-step undo always available. *(Built and verified live: caught two accidental wrong-path writes in testing, action-specific confirm wording, working undo that actually restores/deletes files on disk.)*

## Success signal for MVP (not revenue)

- A working prototype used repeatedly (not just once) by 5–10 real blind/screen-reader developers
- Direct, specific feedback that changes the product — proof of real engagement, not a polite pass
- At least one strong, credible testimonial: something like "first AI tool that didn't assume I already knew how to code, and didn't just make Claude Code readable — it made it make sense"
- Explicitly: feedback that distinguishes this from "I could just turn on Claude Code's screen reader mode" — if real users say that's equivalent, that's a critical, product-defining signal, not something to argue against

## MVP framing (plain version)

A UI where a user talks or types to Claude (via the Agent SDK), built so that no prior knowledge of terminals, tools, or command syntax is ever required — and so a screen reader (NVDA/JAWS/VoiceOver — the user's own existing software) can read everything properly as a fallback layer, not the only layer. Two separate things happening together: (1) real structure in the code (ARIA labels, headings, live regions) so a screen reader can announce things correctly, and (2) a plain-language layer that turns raw agent output into short, clear status updates and asks before doing anything risky — so what gets read or spoken is useful and safe, never a wall of logs and never assuming technical background.

## Conversational design requirements (locked in, all built and verified)

- Always conversational, no silence. Every state gets a short spoken/announced line.
- Actions, never internals. Never "running lint check" — always "checking for problems."
- Buttons say what they do, not what they are. "Yes, fix it" / "No, leave it," not "Confirm."
- Concise, always. One short sentence per state change; more detail only on request ("Tell me more").
- Fixed-phrase translation for MVP, not a fully general jargon-free translator — validated approach, keep it for v1.
- Undo: "Go back to before that change," never "Undo."

## Standards floor

WCAG 2.2 AA as a baseline (not a target), proper semantic structure built in from day one. Real usability testing with actual screen-reader users in the build loop — **this has still not happened and is now the single most urgent open item**, more urgent than it was before this revision, given the competitive landscape findings above.

## Why us (founder-market fit — still the single most important unresolved item)

Current answer: co-founder's father is a stroke patient (hemiparesis) working full-time at Microsoft, navigating exactly this class of problem in a real technical job every day. Direct, close, ongoing ground truth — not a persona invented for a pitch. Still true, still not enough on its own: the open item from the original draft stands unchanged — **what is our actual connection to this community, who have we already talked to, and what has changed in the product because of what we heard.** Zero conversations have happened yet. This is now more urgent, not less, given a competitor-shipped feature just narrowed the claim being made — real user reaction is the only way to know if the narrower claim still matters to anyone.

## Founding team

- Co-founder 1: [name] — building/execution
- Co-founder 2 (dad): stroke patient, hemiparesis, current Microsoft employee. Brings lived daily experience of the core problem plus insider credibility on how large tech companies think about accessibility — worth noting Microsoft Research has also published directly in this space (see Competitive landscape), which may be a useful internal connection to pursue, carefully, given IP/conflict considerations below.

Open items to resolve before formalizing (not legal advice — verify with an actual lawyer / Microsoft's own policies):

- Check his Microsoft employment agreement for IP assignment and moonlighting/conflict-of-interest clauses before building anything substantial — especially given overlap with Microsoft's own accessibility/AI work, which is now confirmed to be active and public, not hypothetical
- Decide and agree on roles explicitly (operating cofounder vs. advisor-with-equity)
- Agree on equity split based on expected ongoing contribution, not just origin story
- Set a standard multi-year vesting schedule with a cliff for both founders
- Have a plain, early conversation about what happens to his equity/role if his health status changes

## Immediate next steps (revised order)

1. **Identify and reach out to 15–20 blind/screen-reader-using developers** (accessibility Slack/Discord communities, r/Blind, NFB tech groups, blind developer meetups). Show them the working prototype directly, and explicitly ask how it compares to Claude Code's own `--ax-screen-reader` mode — don't avoid the comparison, lead with it.
2. Document specific, recurring pain points from those conversations, specifically including whether the plain-language/risk/undo/voice layer is perceived as meaningfully different from "turn on screen reader mode" — this is now the central open question.
3. Test with NVDA yourself (you have it installed) before showing anyone else — still not done as of this revision.
4. Deploy somewhere real (Vercel/Render) so testers get a link, not a screen-share — still not done.
5. Decide on a real company name and verify trademark/domain availability.
6. Revisit the competitive landscape section above again before any funding conversation — this space moved during the build window of this very project; assume it will keep moving.

## Product type: platform or product?

Unchanged from original draft: this is a product, not a platform, in v1. Architecture should be platform-shaped so it can become a real platform later — but the product, roadmap, and pitch should describe v1 as a focused product for a specific user base.

## Persona taxonomy (full landscape, not all in scope for v1 — unchanged)

1. Vision — blind/screen-reader-dependent (MVP focus); low vision/magnification; color blindness
2. Motor — hemiparesis/one-sided impairment (dad's case, v1 fast-follow); tremor/fine motor; RSI; full paralysis/switch-access/eye-tracking; amputees/adapted hardware
3. Hearing — deaf/hard of hearing (requires text/visual equivalent for every audio cue by default)
4. Cognitive/learning — cognitive load sensitivity, ADHD, learning disabilities; memory-related conditions
5. Speech — stutter, aphasia, post-stroke articulation differences (requires strong non-voice input path, not voice-only)
6. Situational/temporary — injury, noisy environments, hands-full situations
7. Aging — usually combined mild vision/motor decline plus lower tech comfort
8. Non-technical, no disability — caregivers, domain experts — **now closer to the headline claim than a later expansion case, given the competitive landscape findings**
9. Combined/multiple disabilities — ~16% of screen reader users report multiple disabilities

## Architecture principle for handling all personas without N separate products (unchanged)

1. One underlying state/event model ("what's happening, what changed, what needs a decision") — persona-agnostic
2. Multiple rendering layers on top of it (screen-reader-structured audio, high-contrast visual, text-with-redundancy-for-audio-cues, interchangeable voice/text input)
3. A per-user adaptive layer (verbosity, confirmation sensitivity, input modality) learned per individual, not assumed from disability category

## Long-term vision: who this expands to (for YC pitch — this is now closer to the real day-one story, not just a later slide)

The MVP starts narrow and hard (blind/screen-reader developers) on purpose — proving the core design against the hardest case first. The same architecture is designed to expand to motor-impaired/injured/fatigued users, deaf/hard-of-hearing users, cognitive-load-sensitive users, non-technical beginners with no coding background, older adults, kids and first-time builders, caregivers, and eventually anyone with an idea who doesn't yet know how to build it.

**Revised pitch framing**: this isn't "an accessible version of an existing AI coding tool" — that specific claim is now weaker, since Anthropic ships that natively. This is a plain-language front door to directing AI agents that requires zero technical background, proven first against users with zero tolerance for a bad interface. State the big vision explicitly in the application; describe execution as deliberately narrow and sequenced, starting with the hardest, most demanding test group — not because they're the market, but because they're the proof.

## V1 scope decision (explicit, unchanged)

Build for category 1 (blind/screen-reader) first. Architect so category 2 (motor, including hemiparesis) is a fast follow. All other categories are an explicit later roadmap.

## MVP build status (as of 2026-08-25 — see also README.md for technical detail)

Steps 1–8 done and verified live: conversational shell, Agent SDK backend running in the background, hold-to-talk voice, plain-language fixed-phrase status layer with simultaneous TTS + ARIA live region, real risk-tiered confirmation wired through the Agent SDK's `canUseTool` (verified catching accidental wrong-path writes), one-step undo (verified restoring/deleting real files on disk), calm non-technical visual design.

Not done: step 9 (test with NVDA yourself), step 10 (deploy somewhere real), step 11 (real users) — these are now the entire remaining critical path, more urgent than before given the competitive landscape findings above.

## Open questions to resolve before going further

- Whether real users perceive this as meaningfully different from Claude Code's own screen-reader mode — the central open question as of this revision
- Exact risk-tiering rules for confirmation (current fixed heuristics are a reasonable v1, not exhaustively tested)
- How much detail to default to in the status stream, and how that should adapt per user
- Which screen readers/platforms to support first (NVDA and JAWS split desktop roughly evenly; VoiceOver dominates mobile)
- Whether to pursue YC now (idea-stage acceptable) or wait for more user validation first — leans more toward "get real validation first" given this revision
