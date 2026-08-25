import { query } from "@anthropic-ai/claude-agent-sdk";

export interface AgentTurnResult {
  /** The full assistant reply, for now shown as plain text. */
  reply: string;
  /**
   * One short plain-language line describing what happened, meant for a
   * screen-reader live region. This is a placeholder pass — the real
   * fixed-phrase translation layer (build step 5) replaces this with
   * something driven by which tools actually ran, not just "done".
   */
  statusLine: string;
}

/**
 * Runs a single agent turn for a plain-language user message and waits for
 * the full result. This is the basic request/response loop from build step
 * 3 — no streaming yet, no risk-tiered confirmation yet (step 6), no ARIA
 * wiring (that lives entirely in the client). Everything after this
 * function is about how the result is presented, not how it's produced.
 */
export async function runAgentTurn(userMessage: string): Promise<AgentTurnResult> {
  let reply = "";

  for await (const msg of query({
    prompt: userMessage,
    options: {
      // MVP: ask before anything happens. Risk-tiering (read-only vs edit
      // vs destructive) replaces this blanket prompt in build step 6.
      permissionMode: "default",
    },
  })) {
    if (msg.type === "assistant") {
      for (const block of msg.message.content) {
        if (block.type === "text") {
          reply += block.text;
        }
      }
    }
  }

  return {
    reply: reply.trim() || "I didn't get a response back. Want to try again?",
    statusLine: "Done. Here's what I found.",
  };
}
