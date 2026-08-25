import express from "express";
import cors from "cors";
import { runAgentTurn } from "./agent.js";

const app = express();
app.use(cors());
app.use(express.json());

/**
 * MVP endpoint: takes a plain-language user message, runs one agent turn,
 * and returns a short plain-language status line plus the full reply.
 *
 * This is intentionally request/response for step 3 of the build plan.
 * Streaming status updates (step 5, the live-region status layer) get
 * layered on top of this once the basic loop is proven.
 */
app.post("/api/message", async (req, res) => {
  const { message } = req.body ?? {};

  if (typeof message !== "string" || message.trim().length === 0) {
    res.status(400).json({ error: "message is required" });
    return;
  }

  try {
    const result = await runAgentTurn(message);
    res.json(result);
  } catch (err) {
    console.error("Agent turn failed:", err);
    res.status(500).json({
      error: "Something went wrong talking to the agent.",
      statusLine: "That didn't work. Want to try again?",
    });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001;
app.listen(PORT, () => {
  console.log(`Handrail AI server listening on http://localhost:${PORT}`);
});
