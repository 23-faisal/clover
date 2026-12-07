import express from "express";
import "dotenv/config";
import cors from "cors";
import { clerkMiddleware } from "@clerk/express";
import { clerkWebhookHandler } from "./webhooks/clerk";
import { getEnv } from "./lib/env";

import path from "node:path";
import fs from "node:fs";

const app = express();
const env = getEnv();

const rawJson = express.raw({ type: "application/json", limit: "1mb" });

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
});
