import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useSpeechRecognition } from "./useSpeechRecognition";

interface Turn {
  id: number;
  message: string;
  reply: string;
}

interface TaskState {
  id: string;
  status: "running" | "done" | "error";
  statusLine: string;
  reply: string;
}

const POLL_INTERVAL_MS = 1200;

/**
 * MVP shell (build steps 2-5): text input, voice button, background task
 * polling so the agent can keep working while the UI stays responsive, and
 * a global "what's happening?" interrupt that answers instantly from
 * whatever's already known — no new agent turn, never blocked on the task
 * it's asking about. Risk-tiered confirm (step 6) and undo (step 7) are
 * still not built — anything beyond read-only tool use will still stall
 * with no way to approve it through this UI.
 */
export default function App() {
  const [input, setInput] = useState("");
  const [statusLine, setStatusLine] = useState("Ready. Type or speak what you'd like help with.");
  const [isBusy, setIsBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [errorLine, setErrorLine] = useState<string | null>(null);
  // Toggled on every explicit "what's happening?" check so the live region
  // re-announces even when the underlying status line hasn't changed —
  // aria-live only fires on a text diff, and an unanswered "did you hear
  // me?" is worse than a harmless duplicate announcement.
  const [announceTick, setAnnounceTick] = useState(false);

  const pollRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const handleHeard = useCallback((transcript: string) => {
    // Instant acknowledgment of what was understood, before anything is
    // sent — so a mishear can be caught and corrected, not just trusted.
    setInput(transcript);
    setStatusLine(`Heard: "${transcript}". Press Send if that's right, or edit it first.`);
  }, []);

  const speech = useSpeechRecognition(handleHeard);

  function pollTask(taskId: string, originalMessage: string) {
    stopPolling();
    pollRef.current = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/tasks/${taskId}`);
        if (!res.ok) return;
        const task: TaskState = await res.json();

        setStatusLine(task.statusLine);

        if (task.status === "done") {
          stopPolling();
          setTurns((prev) => [...prev, { id: prev.length, message: originalMessage, reply: task.reply }]);
          setIsBusy(false);
          setInput("");
        } else if (task.status === "error") {
          stopPolling();
          setErrorLine(task.statusLine);
          setIsBusy(false);
        }
      } catch {
        // Transient network hiccup on one poll tick isn't worth alarming
        // the user over — the next tick will either recover or the whole
        // thing will time out through a later error state.
      }
    }, POLL_INTERVAL_MS);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const message = input.trim();
    if (!message || isBusy) return;

    setErrorLine(null);
    setIsBusy(true);
    setStatusLine(`Got it: "${message}". Working on that now...`);

    try {
      const res = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorLine(data.statusLine ?? "Something went wrong. Want to try again?");
        setStatusLine(data.statusLine ?? "Something went wrong.");
        setIsBusy(false);
        return;
      }

      pollTask(data.taskId, message);
    } catch {
      const line = "I couldn't reach the agent. Want to try again?";
      setErrorLine(line);
      setStatusLine(line);
      setIsBusy(false);
    }
  }

  const checkWhatsHappening = useCallback(async () => {
    try {
      const res = await fetch("/api/status");
      const data = await res.json();
      setStatusLine(data.statusLine ?? "Nothing is running right now.");
      setAnnounceTick((t) => !t);
    } catch {
      setStatusLine("I couldn't check right now. Want to try again?");
      setAnnounceTick((t) => !t);
    }
  }, []);

  // Global interrupt: works from anywhere on the page, not just when the
  // status button has focus, so a task running in the background can
  // always be checked on without hunting for a control first.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void checkWhatsHappening();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [checkWhatsHappening]);

  return (
    <main>
      <h1>Handrail AI</h1>
      <p>Tell it what you'd like help with, in plain language.</p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="message-input">What would you like help with?</label>
        <br />
        <input
          id="message-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isBusy}
          autoComplete="off"
        />
        <button type="submit" disabled={isBusy || !input.trim()}>
          {isBusy ? "Working..." : "Send"}
        </button>
        {speech.isSupported && (
          <button
            type="button"
            disabled={isBusy}
            aria-pressed={speech.isListening}
            onClick={() => {
              if (speech.isListening) {
                speech.stop();
              } else {
                setStatusLine("Listening...");
                speech.start();
              }
            }}
          >
            {speech.isListening ? "Stop talking" : "Talk instead of type"}
          </button>
        )}
      </form>

      {/* Always available, whether or not anything is running — the whole
          point is not needing to hunt for this while something's in
          progress elsewhere on the page. Alt+Shift+S works from anywhere. */}
      <button type="button" className="whats-happening" onClick={() => void checkWhatsHappening()}>
        What's happening? <span className="hint">(or press Alt+Shift+S anytime)</span>
      </button>

      {/* Live region: this is what a screen reader announces automatically
          as status changes, without the user needing to hunt for it. */}
      <div role="status" aria-live="polite">
        {statusLine}
        {announceTick ? "​" : ""}
      </div>

      {errorLine && (
        <div role="alert">
          {errorLine}
        </div>
      )}

      <h2>Conversation</h2>
      {turns.length === 0 ? (
        <p>Nothing yet.</p>
      ) : (
        <ol aria-label="Conversation history">
          {turns.map((turn) => (
            <li key={turn.id}>
              <p>
                <strong>You said:</strong> {turn.message}
              </p>
              <p>
                <strong>Reply:</strong> {turn.reply}
              </p>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
