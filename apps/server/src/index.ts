import "./env.js";
import express, { type Request, type Response } from "express";
import cors from "cors";
import { queryModels, queryNews } from "@repo/ai";


const app = express();
const PORT = Number(process.env.PORT ?? 3001);

const models = [
  "gpt-oss:120b-cloud",
  "qwen3-coder:480b-cloud",
  "glm-4.7:cloud",
  "gemma4:31b-cloud",
];

app.use(cors());
app.use(express.json());

/** Liveness/health check used by the web app. */
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

/** Reports which AI model the server is configured to use. */
app.get("/api/ai/info", (_req: Request, res: Response) => {
  res.json({ model: process.env.OPENAI_MODEL ?? "gpt-4o" });
});

/**
 * Accepts a query string in the request body and returns an AI-generated answer.
 */
app.post("/api/query", async (req: Request, res: Response) => {
  const { q, liveUi } = (req.body ?? {}) as {
    q?: unknown;
    liveUi?: unknown;
  };

  if (typeof q !== "string" || q.trim().length === 0) {
    res.status(400).json({ error: "Body must include a non-empty string `q`." });
    return;
  }

  const query = q.trim();
  console.log("Received query:", query);

  const results = await queryModels({
    prompt: query,
    models,
    liveUi: liveUi === true,
  });

  res.json({ query, receivedAt: new Date().toISOString(), results });
})

app.post("/api/news", async (req: Request, res: Response) => {
  const { topic } = (req.body ?? {}) as {
    topic?: unknown;
  };
  
  if (typeof topic !== "string" || topic.trim().length === 0) {
    res.status(400).json({ error: "Body must include a non-empty string `topic`." });
    return;
  }

  const authHeader = req.headers.authorization;
  let tavilyApiKey: string | undefined;
  if (authHeader && authHeader.startsWith("Bearer tvly-")) {
    tavilyApiKey = authHeader.substring("Bearer ".length).trim();
  }

  const newsResults = await queryNews({
    topic: topic.trim(),
    models,
    tavilyApiKey,
  });

  res.json({ topic, receivedAt: new Date().toISOString(), newsResults });

})

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
