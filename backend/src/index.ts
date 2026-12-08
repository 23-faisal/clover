import express from "express";
import "dotenv/config";
import cors from "cors";
import { clerkClient, clerkMiddleware, getAuth } from "@clerk/express";
import { clerkWebhookHandler } from "./webhooks/clerk";
import { getEnv } from "./lib/env";
import { upsertUserFromClerk } from "./lib/users";
import job from "./lib/cron";

import path from "node:path";
import fs from "node:fs";

const app = express();
const env = getEnv();

// it's important not to parse the webhook event data, it should be in raw format
app.post(
  "/webhooks/clerk",
  express.raw({
    type: "application/json",
    limit: "1mb",
  }),
  clerkWebhookHandler,
);

app.use(express.json());
app.use(cors());
app.use(clerkMiddleware());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

/**
 * Fallback sync for local development (Clerk webhooks cannot reach localhost
 * without a tunnel) and for clients that just signed in. The webhook remains
 * the source of truth in production; this is idempotent because of the upsert.
 */
app.post("/api/auth/sync", async (req, res) => {
  const { userId } = getAuth(req);

  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const user = await clerkClient.users.getUser(userId);
    await upsertUserFromClerk(user);
    res.json({ ok: true });
  } catch (error) {
    console.error("User sync error", error);
    res.status(500).json({ error: "Failed to sync user" });
  }
});

const PORT = env.PORT || 3001;

const publicDir = path.join(process.cwd(), "public");
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));

  app.get("/{*any}", (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }

    if (req.path.startsWith("/api") || req.path.startsWith("/webhooks")) {
      next();
      return;
    }

    res.sendFile(path.join(publicDir, "index.html"), (err) => next(err));
  });
}

app.listen(PORT, () => {
  console.log(`App is listening to port: ${PORT}`);
  if (env.NODE_ENV === "production") {
    job.start();
  }
});
