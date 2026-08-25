import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { startAgentTask } from "./agent.js";
import { createTask, getCurrentTask, getTask } from "./taskStore.js";

const app = express();
app.use(cors());
app.use(express.json());

/**
 * Kicks off an agent turn in the background and returns immediately with a
 * task id, instead of blocking until the whole turn finishes (build step
 * 3's behavior). The UI polls /api/tasks/:id for progress. This is what
 * makes the "ask what's happening at any time" interrupt possible — the
 * request that started the work and the request asking about it are now
 * two separate things.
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

/** Poll a specific task's current status/result. */
app.get("/api/tasks/:id", (req, res) => {
  const task = getTask(req.params.id);
  if (!task) {
    res.status(404).json({ error: "No task with that id." });
    return;
  }
  res.json(task);
});

/**
 * The "what's happening?" interrupt: answers instantly from whatever the
 * most recent task's accumulated state already is — no new agent turn, no
 * waiting on the task that's still running. If nothing has ever run, says
 * so plainly rather than returning an empty/ambiguous response.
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

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;
app.listen(PORT, () => {
  console.log(`Handrail AI server listening on http://localhost:${PORT}`);
});
