import { FormEvent, useState } from "react";

interface Turn {
  id: number;
  message: string;
  reply: string;
}

/**
 * Bare-bones MVP shell (build steps 2-3): a text input, an output area,
 * no visual styling yet. Semantic structure and ARIA live regions are
 * included from the start rather than retrofitted later, per the plan's
 * standards floor — but voice input (step 4), the real plain-language
 * status layer (step 5), risk-tiered confirm (step 6), and undo (step 7)
 * are not built yet.
 */
export default function App() {
  const [input, setInput] = useState("");
  const [statusLine, setStatusLine] = useState("Ready. Type what you'd like help with.");
  const [isBusy, setIsBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [errorLine, setErrorLine] = useState<string | null>(null);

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
        return;
      }

      setTurns((prev) => [...prev, { id: prev.length, message, reply: data.reply }]);
      setStatusLine(data.statusLine ?? "Done.");
      setInput("");
    } catch {
      const line = "I couldn't reach the agent. Want to try again?";
      setErrorLine(line);
      setStatusLine(line);
    } finally {
      setIsBusy(false);
    }
  }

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
      </form>

      {/* Live region: this is what a screen reader announces automatically
          as status changes, without the user needing to hunt for it. */}
      <div role="status" aria-live="polite">
        {statusLine}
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
