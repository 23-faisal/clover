import express from "express";
import "dotenv/config";
import cors from "cors";
import { clerkMiddleware } from "@clerk/express";
import { clerkWebhookHandler } from "./webhooks/clerk";
import { getEnv } from "./lib/env";

const app = express();
const env = getEnv();

const rawJson = express.raw({ type: "application/json", limit: "1mb" });

// it's important not to parse the webhook event data, it should be in raw format
app.post("/webhooks/clerk", rawJson, async (req, res) => {
  void clerkWebhookHandler(req, res);
});

app.use(express.json());
app.use(cors());
app.use(clerkMiddleware());

const PORT = env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`App is listening to port: ${PORT}`);
});
