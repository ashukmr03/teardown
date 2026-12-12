import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectDb } from "./db.js";
import api from "./routes/api.js";
import { startScheduler } from "./scheduler.js";

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use("/api", api);
// In production, serve the built React app from the same server.
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");
app.use(express.static(dist));
app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, "index.html"), (e) => e && res.status(404).end()));

await connectDb();
startScheduler();
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Teardown API on http://localhost:${port}`));
