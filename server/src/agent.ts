import { query } from "@anthropic-ai/claude-agent-sdk";
import { completeTask, failTask, updateStatus } from "./taskStore.js";
import { translateMessageToStatus } from "./statusTranslator.js";

/**
 * Starts an agent turn in the background and returns immediately — the
 * caller doesn't await this settling, only its kickoff. Status updates and
 * the final reply land in the task store as they happen, so the UI can
 * poll for progress and a separate "what's happening?" query can answer
 * instantly from accumulated state instead of blocking on the task itself.
 *
 * This replaces the old blocking runAgentTurn from build step 3. Nothing
 * about risk-tiered confirmation (step 6) is here yet — permissionMode
 * stays "default", so anything beyond read-only tool use will still stall
 * with no way to approve it through this UI.
 */
export function startAgentTask(taskId: string, userMessage: string): void {
  void runInBackground(taskId, userMessage);
}

async function runInBackground(taskId: string, userMessage: string): Promise<void> {
  let reply = "";

  try {
    for await (const msg of query({
      prompt: userMessage,
      options: {
        permissionMode: "default",
      },
    })) {
      // The result message's status line is handled by completeTask/failTask
      // below (which also carries the reply) — announcing it here too would
      // duplicate the final line in the history.
      if (msg.type !== "result") {
        const statusLine = translateMessageToStatus(msg);
        if (statusLine) {
          updateStatus(taskId, statusLine);
        }
      }

      if (msg.type === "result" && msg.subtype === "success") {
        reply = msg.result;
      }
    }

    completeTask(
      taskId,
      reply.trim() || "I didn't get a response back. Want to try again?",
      "Done. Here's what I found."
    );
  } catch (err) {
    console.error("Agent turn failed:", err);
    failTask(taskId, "That didn't work. Want to try again?");
  }
}
