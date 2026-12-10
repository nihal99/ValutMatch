import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import path from "path";
import multer from "multer";
import { getProjectRoot } from "./utils/paths.js";

import authRoutes from "./routes/auth.js";
import itemRoutes from "./routes/items.js";
import lostRoutes from "./routes/lost.js";
import verifyRoutes from "./routes/verify.js";
import recoveryRoutes from "./routes/recovery.js";
import adminRoutes from "./routes/admin.js";
import webhookRoutes from "./routes/webhook.js";
import { isGeminiKeyConfigured } from "./services/aiEngine.js";
import { runSeed } from "./seed.js";

dotenv.config({ path: path.join(getProjectRoot(), ".env") });

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_URL || true,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

let seedPromise: Promise<void> | null = null;
app.use("/api", (_req, _res, next) => {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      console.warn("[Seed] Skipped or failed:", (err as Error).message);
    });
  }
  seedPromise.finally(() => next());
});

// Health & AI Configuration status
app.get("/api/health", (_req, res) => {
  const aiConfigured = isGeminiKeyConfigured();
  res.json({
    ok: true,
    service: "VaultMatch AI API",
    aiConfigured,
    aiMode: aiConfigured ? "gemini" : "simulation",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/lost", lostRoutes);
app.use("/api/verify", verifyRoutes);
app.use("/api/recovery", recoveryRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/webhook", webhookRoutes);

// Global error handler (including Multer file size/type rejections)
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(400).json({ error: "Image exceeds the 5MB maximum upload limit." });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }

    if (err instanceof Error) {
      if (err.message.includes("Invalid file type")) {
        res.status(400).json({ error: err.message });
        return;
      }
      console.error("[Server Error]", err);
      res.status(500).json({ error: "Internal server error." });
      return;
    }

    res.status(500).json({ error: "Unknown server error." });
  }
);

async function start() {
  try {
    await runSeed();
  } catch (err) {
    console.warn(
      "[Startup] Database seed skipped or failed (run db:push first if schema is new):",
      (err as Error).message
    );
  }

  app.listen(PORT, () => {
    console.log(`[VaultMatch AI] Server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  start();
}

export default app;
