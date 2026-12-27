import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/error";
import { router } from "./routes";

export const app = express();
app.set("trust proxy", 1); // Render sits behind one proxy; needed for correct rate limiting
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(",").map((o) => o.trim().replace(/\/$/, "")),
    exposedHeaders: ["Content-Disposition"],
  }),
);
app.use(express.json({ limit: "100kb" }));
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.use("/api", router);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});
app.use(errorHandler);
