import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { resolveConfirmation, startAgentTask } from "./agent.js";
import {
  createTask,
  getCurrentTask,
  getTask,
  markLastChangeUndone,
  requestMoreDetail,
} from "./taskStore.js";

const app = express();
app.use(cors());
app.use(express.json());

/**
 * Once this is deployed somewhere public, anyone with the URL could direct
 * the agent to run real commands on the server — not just an API-cost
 * concern, actual code execution on a public host. If APP_PASSCODE is set
 * (Render deploy), every /api request must carry it via the
 * x-app-passcode header. Unset locally, so local dev is unaffected.
 */
const APP_PASSCODE = process.env.APP_PASSCODE?.trim().toLowerCase();
if (APP_PASSCODE) {
  app.use("/api", (req, res, next) => {
    if (req.path === "/health") {
      next();
      return;
    }
    // Case/whitespace-insensitive — this gets typed by family members,
    // possibly one-handed or via voice-to-text, not pasted from a manager.
    const given = req.header("x-app-passcode")?.trim().toLowerCase();
    if (given === APP_PASSCODE) {
      next();
      return;
    }
    res.status(401).json({ error: "wrong passcode" });
  });
}

/**
 * Kicks off an agent turn in the background and returns immediately with a
 * task id, instead of blocking until the whole turn finishes. The UI polls
 * /api/tasks/:id for progress, including any pending yes/no/tell-me-more
 * confirmation the agent is waiting on.
 */
app.post("/api/message", (req, res) => {
  const { message } = req.body ?? {};

  if (typeof message !== "string" || message.trim().length === 0) {
    res.status(400).json({ error: "message is required" });
    return;
  }

  const taskId = randomUUID();
  const task = createTask(taskId, message.trim());
  startAgentTask(taskId, message.trim());

  res.status(202).json({ taskId, statusLine: task.statusLine });
});

/** Poll a specific task's current status/result/pending confirmation. */
app.get("/api/tasks/:id", (req, res) => {
  const task = getTask(req.params.id);
  if (!task) {
    res.status(404).json({ error: "No task with that id." });
    return;
  }
  res.json(task);
});

/**
 * Answers a pending yes/no/tell-me-more confirmation.
 * - "yes"/"no" resolve the agent's paused tool call.
 * - "more" never resolves anything — it just marks the detail as
 *   requested so the next poll includes the fuller explanation, and the
 *   same yes/no/tell-me-more choice stays pending.
 */
app.post("/api/tasks/:id/confirm", (req, res) => {
  const task = getTask(req.params.id);
  if (!task?.pendingConfirmation) {
    res.status(404).json({ error: "Nothing is waiting on a decision right now." });
    return;
  }

  const { decision } = req.body ?? {};

  if (decision === "more") {
    requestMoreDetail(req.params.id);
    res.json(getTask(req.params.id));
    return;
  }

  if (decision !== "yes" && decision !== "no") {
    res.status(400).json({ error: "decision must be 'yes', 'no', or 'more'." });
    return;
  }

  const resolved = resolveConfirmation(task.pendingConfirmation.id, decision);
  if (!resolved) {
    res.status(409).json({ error: "That decision already has an answer." });
    return;
  }

  res.json({ ok: true });
});

/**
 * One-step undo (build step 7): restores the file touched by the most
 * recent confirmed change to its content from just before that change, or
 * deletes it if it didn't exist before. Only covers Write/Edit — a Bash
 * command that was confirmed and run can't be generically reversed, so no
 * undo is offered for those.
 */
app.post("/api/tasks/:id/undo", async (req, res) => {
  const task = getTask(req.params.id);
  const change = task?.lastChange;

  if (!change || change.undone) {
    res.status(404).json({ error: "Nothing to go back to." });
    return;
  }

  try {
    if (change.previousContent === null) {
      await unlink(change.filePath);
    } else {
      await writeFile(change.filePath, change.previousContent, "utf8");
    }
    markLastChangeUndone(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    console.error("Undo failed:", err);
    res.status(500).json({ error: "Couldn't go back to before that change." });
  }
});

/**
 * The "what's happening?" check: answers instantly from whatever the most
 * recent task's accumulated state already is — no new agent turn, no
 * waiting on the task that's still running.
 */
app.get("/api/status", (_req, res) => {
  const task = getCurrentTask();
  if (!task) {
    res.json({ statusLine: "Nothing is running right now.", status: "idle" });
    return;
  }
  res.json({
    statusLine: task.statusLine,
    status: task.status,
    history: task.history,
  });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// In production (Render), serve the built client alongside the API from
// this one process, instead of running two separate services. Local dev
// keeps using the Vite dev server on its own port with a proxy instead —
// this block only activates when the built files actually exist.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"), (err) => {
    if (err) res.status(404).send("Not built yet — run the client build first.");
  });
});

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;
app.listen(PORT, () => {
  console.log(`Handrail AI server listening on http://localhost:${PORT}`);
});
