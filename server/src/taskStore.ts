import type { ActionKind } from "./riskClassifier.js";

export type TaskStatus = "running" | "done" | "error";

export interface PendingConfirmation {
  id: string;
  actionKind: ActionKind;
  summary: string;
  /** Only sent to the client once "Tell me more" has been pressed. */
  detail: string;
  detailRequested: boolean;
}

export interface LastChange {
  filePath: string;
  /** null means the file didn't exist before — undo means deleting it. */
  previousContent: string | null;
  undone: boolean;
}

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
  /** Present while the agent is waiting on a yes/no/tell-me-more decision. */
  pendingConfirmation?: PendingConfirmation;
  /** The most recent file change, if any — lets the UI offer one-step undo. */
  lastChange?: LastChange;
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

export function setPendingConfirmation(
  taskId: string,
  confirmation: Omit<PendingConfirmation, "detailRequested">
): void {
  const task = tasks.get(taskId);
  if (!task) return;
  task.pendingConfirmation = { ...confirmation, detailRequested: false };
  task.statusLine = "I need you to decide something before I go on.";
  task.history.push(task.statusLine);
  task.updatedAt = Date.now();
}

export function requestMoreDetail(taskId: string): void {
  const task = tasks.get(taskId);
  if (!task?.pendingConfirmation) return;
  task.pendingConfirmation.detailRequested = true;
  task.updatedAt = Date.now();
}

export function clearPendingConfirmation(taskId: string): void {
  const task = tasks.get(taskId);
  if (!task) return;
  task.pendingConfirmation = undefined;
  task.updatedAt = Date.now();
}

export function setLastChange(taskId: string, change: Omit<LastChange, "undone">): void {
  const task = tasks.get(taskId);
  if (!task) return;
  task.lastChange = { ...change, undone: false };
  task.updatedAt = Date.now();
}

export function markLastChangeUndone(taskId: string): void {
  const task = tasks.get(taskId);
  if (!task?.lastChange) return;
  task.lastChange.undone = true;
  task.updatedAt = Date.now();
}

export function getTask(id: string): TaskState | undefined {
  return tasks.get(id);
}

/** The task the "what's happening?" interrupt reports on when asked without an id. */
export function getCurrentTask(): TaskState | undefined {
  return currentTaskId ? tasks.get(currentTaskId) : undefined;
}
