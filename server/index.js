import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDemo, makeQuestions, evaluate } from "./ai.js";

try { process.loadEnvFile(); } catch { /* no .env file, e.g. on the host */ }

const app = express();
app.set("trust proxy", 1);
// Only the questions route accepts a large body, because it can carry a resume PDF.
const small = express.json({ limit: "100kb" });
const large = express.json({ limit: "5mb" });
app.use((req, res, next) => (req.path === "/api/questions" ? large : small)(req, res, next));

// Basic rate limit so a public link cannot drain the API quota.
const hits = new Map();
setInterval(() => hits.clear(), 60_000).unref();
function limit(req, res, next) {
  const count = (hits.get(req.ip) || 0) + 1;
  hits.set(req.ip, count);
  if (count > 10) return res.status(429).json({ error: "Too many requests. Wait a minute." });
  next();
}

const clean = (v, max) => String(v ?? "").trim().slice(0, max);

app.get("/api/health", (req, res) => res.json({ ok: true, demo: isDemo() }));

app.post("/api/questions", limit, async (req, res) => {
  const role = clean(req.body?.role, 80);
  if (!role) return res.status(400).json({ error: "Enter a job role." });
  const resume = req.body.resume || "";
  // "JVBER" is how every PDF file starts once it is base64 encoded.
  if (resume && (typeof resume !== "string" || !resume.startsWith("JVBER"))) {
    return res.status(400).json({ error: "Upload a valid PDF resume." });
  }
  try {
    const questions = await makeQuestions({
      role,
      level: clean(req.body.level, 30),
      type: clean(req.body.type, 30),
      context: clean(req.body.context, 4000),
      resume,
      count: [5, 10, 15].includes(Number(req.body.count)) ? Number(req.body.count) : 5,
    });
    res.json({ questions });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

app.post("/api/evaluate", limit, async (req, res) => {
  const list = req.body?.answers;
  if (!Array.isArray(list) || list.length === 0 || list.length > 15) {
    return res.status(400).json({ error: "Send between 1 and 15 answers." });
  }
  try {
    const report = await evaluate({
      role: clean(req.body.role, 80),
      level: clean(req.body.level, 30),
      answers: list.map((a) => ({ question: clean(a?.question, 500), answer: clean(a?.answer, 3000) })),
    });
    res.json(report);
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), "../dist");
app.use(express.static(dist));

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Server on http://localhost:${port}${isDemo() ? " (demo mode)" : ""}`));