import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";

/**
 * Fixed-phrase translation (build step 5's MVP approach — a small mapping
 * for the small set of MVP actions, not a fully general jargon-free
 * translator; see the plan's "Translation approach for MVP" note). Never
 * surface tool names, file paths, or technical vocabulary to the user —
 * only what's happening, in plain action terms.
 */
const TOOL_PHRASES: Record<string, string> = {
  Read: "Looking through your project",
  Glob: "Looking through your project",
  Grep: "Searching your project",
  Write: "Making changes",
  Edit: "Making changes",
  NotebookEdit: "Making changes",
  Bash: "Running that for you",
  WebFetch: "Looking something up",
  WebSearch: "Looking something up",
  Task: "Delegating part of this",
  TodoWrite: "Planning the next steps",
};

/**
 * Returns a short plain-language status line for one SDK message, or null
 * if this message isn't worth announcing as a status change (e.g. plain
 * text content mid-stream — that goes in the reply, not the live status).
 */
export function translateMessageToStatus(msg: SDKMessage): string | null {
  if (msg.type === "assistant") {
    for (const block of msg.message.content) {
      if (block.type === "tool_use") {
        return TOOL_PHRASES[block.name] ?? "Working on it";
      }
    }
    return null;
  }

  if (msg.type === "result") {
    return msg.subtype === "success"
      ? "Done. Here's what I found."
      : "That didn't work. Want to try again?";
  }

  return null;
}
