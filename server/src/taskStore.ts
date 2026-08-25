export type TaskStatus = "running" | "done" | "error";

export interface TaskState {
  id: string;
  message: string;
  status: TaskStatus;
  /** Most recent plain-language status line — what a live region announces. */
  statusLine: string;
  /** Every status line so far, in order, for the on-demand roll-up. */
  history: string[];
  /** Final assistant reply text, populated once status is "done". */
  reply: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * In-memory task store so agent work can run in the background while the
 * UI polls for status, and so a separate "what's happening?" query can be
 * answered instantly from accumulated state instead of waiting on the
 * task itself or starting a new agent turn. Single-process, single-user
 * MVP — fine for local dev, would need a real store (Redis, DB) to survive
 * a server restart or serve multiple users.
 */
const tasks = new Map<string, TaskState>();
let currentTaskId: string | null = null;

export function createTask(id: string, message: string): TaskState {
  const task: TaskState = {
    id,
    message,
    status: "running",
    statusLine: "Got it. Working on that now.",
    history: ["Got it. Working on that now."],
    reply: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  tasks.set(id, task);
  currentTaskId = id;
  return task;
}

export function updateStatus(id: string, statusLine: string): void {
  const task = tasks.get(id);
  if (!task || task.status !== "running") return;
  task.statusLine = statusLine;
  task.history.push(statusLine);
  task.updatedAt = Date.now();
}

export function completeTask(id: string, reply: string, statusLine: string): void {
  const task = tasks.get(id);
  if (!task) return;
  task.status = "done";
  task.reply = reply;
  task.statusLine = statusLine;
  task.history.push(statusLine);
  task.updatedAt = Date.now();
}

export function failTask(id: string, statusLine: string): void {
  const task = tasks.get(id);
  if (!task) return;
  task.status = "error";
  task.statusLine = statusLine;
  task.history.push(statusLine);
  task.updatedAt = Date.now();
}

export function getTask(id: string): TaskState | undefined {
  return tasks.get(id);
}

/** The task the "what's happening?" interrupt reports on when asked without an id. */
export function getCurrentTask(): TaskState | undefined {
  return currentTaskId ? tasks.get(currentTaskId) : undefined;
}
