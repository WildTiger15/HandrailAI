import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useSpeechRecognition } from "./useSpeechRecognition";
import { isSpeechSynthesisSupported, speak, stopSpeaking } from "./speech";
import { apiFetch, PasscodeError, setStoredPasscode } from "./api";

type ActionKind = "fix" | "delete" | "send" | "save" | "purchase" | "run";

interface PendingConfirmation {
  id: string;
  actionKind: ActionKind;
  summary: string;
  detail: string;
  detailRequested: boolean;
}

interface LastChange {
  undone: boolean;
}

interface Turn {
  id: string;
  userText: string;
  statusLine: string;
  reply: string | null;
  isError: boolean;
  pendingConfirmation: PendingConfirmation | null;
  lastChange: LastChange | null;
  isStatusCheck?: boolean;
}

const POLL_INTERVAL_MS = 1000;
const SR_ACTIVE_KEY = "handrail_screen_reader_active";

// Button wording never says just "Confirm"/"Cancel" — it names the action.
const CONFIRM_LABELS: Record<ActionKind, { yes: string; no: string }> = {
  fix: { yes: "Yes, fix it", no: "No, leave it" },
  delete: { yes: "Yes, delete it", no: "No, keep it" },
  send: { yes: "Yes, send it", no: "No, don't send" },
  save: { yes: "Yes, save it", no: "No, don't save" },
  purchase: { yes: "Yes, go ahead", no: "No, stop" },
  run: { yes: "Yes, go ahead", no: "No, stop" },
};

// Fixed-phrase recognition for "what's happening?" as a normal message,
// not a separate control — matches the plan's small-fixed-set translation
// approach rather than trying to understand arbitrary phrasing.
const STATUS_CHECK_PATTERNS = [
  /^what'?s happening\??$/i,
  /^what is happening\??$/i,
  /^what did you just do\??$/i,
  /^what just happened\??$/i,
  /^what happened\??$/i,
  /^what'?s going on\??$/i,
  /^what is going on\??$/i,
  /^what are you doing\??$/i,
  /^how'?s it going\??$/i,
  /^status\??$/i,
];

function isStatusCheck(text: string): boolean {
  const t = text.trim();
  return STATUS_CHECK_PATTERNS.some((p) => p.test(t));
}

let turnCounter = 0;
function nextLocalId(prefix: string): string {
  turnCounter += 1;
  return `${prefix}-${Date.now()}-${turnCounter}`;
}

/**
 * MVP conversational loop, refined per the accessibility spec: hold-to-talk
 * voice, simultaneous text + spoken status (narrated by default for every
 * user, routed through the ARIA live region instead when a screen reader
 * is self-reported active), action-specific confirm wording with a
 * "tell me more" option, one-step undo, and a calm, non-technical visual
 * style. One thread, no accounts/settings/dashboard.
 */
export default function App() {
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [voiceHint, setVoiceHint] = useState("Hold to talk, or type below.");
  // Only relevant once this is deployed publicly and a passcode is set
  // server-side — local dev never sees this screen. A wrong/expired
  // passcode anywhere below routes here via handlePasscodeError.
  const [needsPasscode, setNeedsPasscode] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [srActive, setSrActive] = useState(() => {
    try {
      return localStorage.getItem(SR_ACTIVE_KEY) === "true";
    } catch {
      return false;
    }
  });

  const srActiveRef = useRef(srActive);
  useEffect(() => {
    srActiveRef.current = srActive;
    try {
      localStorage.setItem(SR_ACTIVE_KEY, String(srActive));
    } catch {
      // Storage can be unavailable (private browsing, etc.) — the toggle
      // still works for the session, it just won't persist. Not worth
      // interrupting the user over.
    }
    if (srActive) stopSpeaking();
  }, [srActive]);

  const pollersRef = useRef<Map<string, number>>(new Map());
  const lastAnnouncedRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    return () => {
      pollersRef.current.forEach((id) => window.clearInterval(id));
    };
  }, []);

  // Speaks a line aloud unless a screen reader is already announcing the
  // live region — never both at once. The text is always in the transcript
  // regardless, so nothing is ever audio-only.
  const announce = useCallback((turnId: string, text: string) => {
    if (!text) return;
    if (lastAnnouncedRef.current.get(turnId) === text) return;
    lastAnnouncedRef.current.set(turnId, text);
    if (!srActiveRef.current) speak(text);
  }, []);

  function handlePasscodeError() {
    setNeedsPasscode(true);
  }

  function updateTurn(id: string, patch: Partial<Turn>) {
    setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  function stopPolling(taskId: string) {
    const intervalId = pollersRef.current.get(taskId);
    if (intervalId !== undefined) {
      window.clearInterval(intervalId);
      pollersRef.current.delete(taskId);
    }
  }

  function startPolling(taskId: string) {
    if (pollersRef.current.has(taskId)) return;
    const intervalId = window.setInterval(async () => {
      try {
        const res = await apiFetch(`/api/tasks/${taskId}`);
        if (!res.ok) return;
        const task = await res.json();

        updateTurn(taskId, {
          statusLine: task.statusLine,
          reply: task.status === "done" ? task.reply : null,
          isError: task.status === "error",
          pendingConfirmation: task.pendingConfirmation ?? null,
          lastChange: task.lastChange ?? null,
        });

        const announceText = task.pendingConfirmation?.summary || task.reply || task.statusLine;
        announce(taskId, announceText);

        if (task.status !== "running") {
          stopPolling(taskId);
        }
      } catch (err) {
        if (err instanceof PasscodeError) {
          stopPolling(taskId);
          handlePasscodeError();
          return;
        }
        // A transient poll-tick failure isn't worth alarming the user over.
      }
    }, POLL_INTERVAL_MS);
    pollersRef.current.set(taskId, intervalId);
  }

  async function handleUserMessage(rawText: string) {
    const text = rawText.trim();
    if (!text) return;
    setInput("");

    if (isStatusCheck(text)) {
      const id = nextLocalId("status");
      setTurns((prev) => [
        ...prev,
        { id, userText: text, statusLine: "", reply: null, isError: false, pendingConfirmation: null, lastChange: null, isStatusCheck: true },
      ]);
      try {
        const res = await apiFetch("/api/status");
        const data = await res.json();
        const answer: string = data.statusLine ?? "Nothing is running right now.";
        updateTurn(id, { reply: answer });
        announce(id, answer);
      } catch (err) {
        if (err instanceof PasscodeError) {
          handlePasscodeError();
          return;
        }
        const answer = "I couldn't check right now. Want to try again?";
        updateTurn(id, { reply: answer, isError: true });
        announce(id, answer);
      }
      return;
    }

    try {
      const res = await apiFetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();

      if (!res.ok) {
        const id = nextLocalId("err");
        const line = data.statusLine ?? "Something went wrong. Want to try again?";
        setTurns((prev) => [...prev, { id, userText: text, statusLine: "", reply: line, isError: true, pendingConfirmation: null, lastChange: null }]);
        announce(id, line);
        return;
      }

      setTurns((prev) => [
        ...prev,
        {
          id: data.taskId,
          userText: text,
          statusLine: data.statusLine,
          reply: null,
          isError: false,
          pendingConfirmation: null,
          lastChange: null,
        },
      ]);
      announce(data.taskId, data.statusLine);
      startPolling(data.taskId);
    } catch (err) {
      if (err instanceof PasscodeError) {
        handlePasscodeError();
        return;
      }
      const id = nextLocalId("err");
      const line = "I couldn't reach the agent. Want to try again?";
      setTurns((prev) => [...prev, { id, userText: text, statusLine: "", reply: line, isError: true, pendingConfirmation: null, lastChange: null }]);
      announce(id, line);
    }
  }

  async function handleConfirmDecision(turnId: string, decision: "yes" | "no" | "more") {
    try {
      const res = await apiFetch(`/api/tasks/${turnId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (decision === "more" && res.ok) {
        const task = await res.json();
        updateTurn(turnId, { pendingConfirmation: task.pendingConfirmation ?? null });
        if (task.pendingConfirmation?.detail) {
          announce(turnId, `${task.pendingConfirmation.summary} ${task.pendingConfirmation.detail}`);
        }
      }
      // "yes"/"no" get picked up on the next regular poll tick, once the
      // agent has actually acted on the decision — no need to special-case
      // it here.
    } catch (err) {
      if (err instanceof PasscodeError) {
        handlePasscodeError();
        return;
      }
      setVoiceHint("I couldn't send that decision. Want to try again?");
      announce(turnId, "I couldn't send that decision. Want to try again?");
    }
  }

  async function handleUndo(turnId: string) {
    try {
      const res = await apiFetch(`/api/tasks/${turnId}/undo`, { method: "POST" });
      if (res.ok) {
        updateTurn(turnId, { lastChange: { undone: true } });
        announce(`${turnId}-undo`, "Went back to before that change.");
      } else {
        announce(`${turnId}-undo`, "I couldn't go back to before that change.");
      }
    } catch (err) {
      if (err instanceof PasscodeError) {
        handlePasscodeError();
        return;
      }
      announce(`${turnId}-undo`, "I couldn't go back to before that change.");
    }
  }

  const handleHeard = useCallback((transcript: string) => {
    void handleUserMessage(transcript);
  }, []);

  const handleNothingHeard = useCallback(() => {
    const line = "I didn't catch that. Hold the button and try again.";
    setVoiceHint(line);
    if (!srActiveRef.current) speak(line);
  }, []);

  const speech = useSpeechRecognition(handleHeard, handleNothingHeard);
  const micButtonRef = useRef<HTMLButtonElement | null>(null);

  // Hold-to-talk from anywhere on the page via the spacebar, as long as
  // focus isn't in the text field (so typing a normal space still works)
  // or on some other control that already uses space for its own purpose.
  useEffect(() => {
    function isSafeForSpacebarHold(): boolean {
      const active = document.activeElement;
      if (active === document.body) return true;
      if (active === micButtonRef.current) return true;
      return false;
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.code === "Space" && !e.repeat && isSafeForSpacebarHold() && speech.isSupported && !speech.isListening) {
        e.preventDefault();
        setVoiceHint("Listening...");
        speech.start();
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.code === "Space" && speech.isListening) {
        e.preventDefault();
        speech.stop();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [speech]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void handleUserMessage(input);
  }

  if (needsPasscode) {
    return (
      <main className="passcode-gate">
        <h1>Handrail AI</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = passcodeInput.trim();
            if (!trimmed) return;
            setStoredPasscode(trimmed);
            setPasscodeInput("");
            setNeedsPasscode(false);
          }}
        >
          <label htmlFor="passcode-input">This is a private test — enter the passcode you were given.</label>
          <br />
          <input
            id="passcode-input"
            type="password"
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            autoComplete="off"
            autoFocus
          />
          <button type="submit" disabled={!passcodeInput.trim()}>
            Continue
          </button>
        </form>
      </main>
    );
  }

  return (
    <main>
      <header>
        <h1>Handrail AI</h1>
        <p>Tell it what you'd like help with, by typing or by voice.</p>
        {isSpeechSynthesisSupported() && (
          <button
            type="button"
            className="sr-toggle"
            aria-pressed={srActive}
            onClick={() => setSrActive((v) => !v)}
          >
            {srActive
              ? "Using a screen reader — spoken replies off"
              : "Turn off spoken replies (I already use a screen reader)"}
          </button>
        )}
      </header>

      {/* The whole conversation is the live region: every new line, status
          change, or confirmation appears here as text and (unless a screen
          reader is self-reported active) is spoken aloud at the same time. */}
      <section
        className="conversation"
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label="Conversation"
      >
        {turns.length === 0 && <p className="empty-hint">Nothing yet — say or type what you'd like help with.</p>}

        {turns.map((turn) => (
          <div className="turn" key={turn.id}>
            <p className="bubble you">
              <span className="who">You</span>
              {turn.userText}
            </p>

            {turn.pendingConfirmation ? (
              <div className="confirm-card">
                <p className="bubble agent status">{turn.pendingConfirmation.summary}</p>
                {turn.pendingConfirmation.detailRequested && (
                  <p className="bubble agent detail">{turn.pendingConfirmation.detail}</p>
                )}
                <div className="confirm-actions">
                  <button type="button" className="confirm-yes" onClick={() => handleConfirmDecision(turn.id, "yes")}>
                    {CONFIRM_LABELS[turn.pendingConfirmation.actionKind].yes}
                  </button>
                  <button type="button" className="confirm-no" onClick={() => handleConfirmDecision(turn.id, "no")}>
                    {CONFIRM_LABELS[turn.pendingConfirmation.actionKind].no}
                  </button>
                  <button type="button" className="confirm-more" onClick={() => handleConfirmDecision(turn.id, "more")}>
                    Tell me more
                  </button>
                </div>
              </div>
            ) : turn.reply === null ? (
              <p className="bubble agent status">{turn.statusLine || "Working on that now..."}</p>
            ) : (
              <>
                <p className={`bubble agent${turn.isError ? " error" : ""}`}>{turn.reply}</p>
                {turn.lastChange && !turn.lastChange.undone && (
                  <button type="button" className="undo-button" onClick={() => handleUndo(turn.id)}>
                    Go back to before that change
                  </button>
                )}
                {turn.lastChange?.undone && <p className="undo-confirmation">Went back to before that change.</p>}
              </>
            )}
          </div>
        ))}
      </section>

      <form onSubmit={handleSubmit} className="composer">
        <label htmlFor="message-input">What would you like help with?</label>
        <div className="composer-row">
          <input
            id="message-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoComplete="off"
            placeholder="Type here, or hold the mic button to talk"
          />
          {speech.isSupported && (
            <button
              type="button"
              ref={micButtonRef}
              className="mic-button"
              aria-pressed={speech.isListening}
              aria-label="Hold to talk"
              onMouseDown={() => {
                setVoiceHint("Listening...");
                speech.start();
              }}
              onMouseUp={() => speech.stop()}
              onMouseLeave={() => speech.isListening && speech.stop()}
              onTouchStart={(e) => {
                e.preventDefault();
                setVoiceHint("Listening...");
                speech.start();
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                speech.stop();
              }}
            >
              {speech.isListening ? "Listening..." : "🎤 Hold to talk"}
            </button>
          )}
          <button type="submit" disabled={!input.trim()}>
            Send
          </button>
        </div>
        <p className="voice-hint" aria-live="polite">
          {voiceHint}
        </p>
      </form>
    </main>
  );
}
