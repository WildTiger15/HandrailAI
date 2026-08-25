import path from "node:path";

export type ActionKind = "fix" | "delete" | "send" | "save" | "purchase" | "run";

export interface RiskDecision {
  needsConfirmation: boolean;
  actionKind: ActionKind;
  /** One short line: what's about to happen. */
  summary: string;
  /** A bit more plain-language detail, for the "Tell me more" option. No jargon. */
  detail: string;
}

// Fixed-phrase classification (matches the plan's MVP translation approach:
// a small mapping for a small set of actions, not a general classifier).
// Read-only tools never need confirmation; anything that changes files or
// runs a command does.
const READ_ONLY_TOOLS = new Set([
  "Read",
  "Glob",
  "Grep",
  "WebFetch",
  "WebSearch",
  "TodoWrite",
  "Task",
]);

const DELETE_PATTERNS = [/\brm\s/i, /\bdel\s/i, /remove-item/i, /\bdrop\s+table\b/i, /\brmdir\b/i];
const SEND_PATTERNS = [
  /\bgit\s+push\b/i,
  /\bnpm\s+publish\b/i,
  /-X\s*POST/i,
  /--request\s*POST/i,
  /\bsendmail\b|\bmail\s/i,
];

function fileLabel(input: Record<string, unknown>): string {
  const filePath = typeof input.file_path === "string" ? input.file_path : null;
  return filePath ? path.basename(filePath) : "a file";
}

export function classifyToolUse(toolName: string, input: Record<string, unknown>): RiskDecision {
  if (READ_ONLY_TOOLS.has(toolName)) {
    return { needsConfirmation: false, actionKind: "fix", summary: "", detail: "" };
  }

  if (toolName === "Write" || toolName === "Edit" || toolName === "NotebookEdit") {
    const name = fileLabel(input);
    return {
      needsConfirmation: true,
      actionKind: "save",
      summary: `Save changes to ${name}?`,
      detail: `This saves new content to ${name}, replacing what's there now. If you say yes, you can always ask me to go back to before this change afterward. If you say no, nothing on your computer changes.`,
    };
  }

  if (toolName === "Bash") {
    const command = typeof input.command === "string" ? input.command : "";

    if (DELETE_PATTERNS.some((p) => p.test(command))) {
      return {
        needsConfirmation: true,
        actionKind: "delete",
        summary: "Delete something?",
        detail: "This removes files or data from your computer. This can't be undone through this app, so I'll only do it if you're sure.",
      };
    }

    if (SEND_PATTERNS.some((p) => p.test(command))) {
      return {
        needsConfirmation: true,
        actionKind: "send",
        summary: "Send something out?",
        detail: "This sends or publishes something outside this project — like pushing code somewhere, or sending a request to another service. If you say no, nothing goes out.",
      };
    }

    return {
      needsConfirmation: true,
      actionKind: "run",
      summary: "Run a command?",
      detail: `This runs a command on your computer: "${command}". I'll only do this if you say yes.`,
    };
  }

  // Unrecognized tool — be conservative and ask rather than assume it's safe.
  return {
    needsConfirmation: true,
    actionKind: "run",
    summary: "Do something on your system?",
    detail: `This uses a capability I don't have a plain-language description for yet (${toolName}). I'll only do it if you say yes.`,
  };
}
