import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { query } from "@anthropic-ai/claude-agent-sdk";
import {
  clearPendingConfirmation,
  completeTask,
  failTask,
  setLastChange,
  setPendingConfirmation,
  updateStatus,
} from "./taskStore.js";
import { classifyToolUse } from "./riskClassifier.js";
import { translateMessageToStatus } from "./statusTranslator.js";

type Decision = "yes" | "no";

/** One resolver per task waiting on a yes/no decision from the UI. */
const confirmationResolvers = new Map<string, (decision: Decision) => void>();

/**
 * Called by the /api/tasks/:id/confirm route once the user answers yes or
 * no. "Tell me more" never touches this — it only updates the displayed
 * detail text and re-presents the same pending confirmation, so the agent
 * stays paused on the same promise until an actual decision arrives.
 */
export function resolveConfirmation(confirmationId: string, decision: Decision): boolean {
  const resolve = confirmationResolvers.get(confirmationId);
  if (!resolve) return false;
  confirmationResolvers.delete(confirmationId);
  resolve(decision);
  return true;
}

/**
 * Starts an agent turn in the background and returns immediately — the
 * caller doesn't await this settling, only its kickoff. Status updates,
 * confirmation prompts, and the final reply all land in the task store as
 * they happen, so the UI can poll for progress without blocking on it.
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
        canUseTool: async (toolName, input) => {
          const decision = classifyToolUse(toolName, input);

          if (!decision.needsConfirmation) {
            return { behavior: "allow", updatedInput: input };
          }

          // Snapshot the file's current content before a write/edit so a
          // later "go back to before that change" has something to restore.
          // Read-only, so it's safe to do before the user has even decided.
          let snapshot: { filePath: string; previousContent: string | null } | null = null;
          if ((toolName === "Write" || toolName === "Edit") && typeof input.file_path === "string") {
            const filePath = input.file_path;
            let previousContent: string | null = null;
            try {
              previousContent = await readFile(filePath, "utf8");
            } catch {
              previousContent = null; // file doesn't exist yet — undo means deleting it
            }
            snapshot = { filePath, previousContent };
          }

          const confirmationId = randomUUID();
          setPendingConfirmation(taskId, {
            id: confirmationId,
            actionKind: decision.actionKind,
            summary: decision.summary,
            detail: decision.detail,
          });

          const userDecision = await new Promise<Decision>((resolve) => {
            confirmationResolvers.set(confirmationId, resolve);
          });

          clearPendingConfirmation(taskId);

          if (userDecision === "no") {
            return { behavior: "deny", message: "The user chose not to allow this action." };
          }

          if (snapshot) {
            setLastChange(taskId, snapshot);
          }

          return { behavior: "allow", updatedInput: input };
        },
      },
    })) {
      // The result message's status line is handled by completeTask/failTask
      // below (which also carries the reply) — announcing it here too would
      // duplicate the final line in the history. Pending-confirmation status
      // is set directly by setPendingConfirmation above, not the translator.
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
