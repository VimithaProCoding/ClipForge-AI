import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { env } from "./config/env.js";
import authRoutes from "./routes/auth.routes.js";
import jobsRoutes from "./routes/jobs.routes.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// 1. Middleware order
// React (Vite) ekka cross-origin dev walata cors + credentials allow karanawa
app.use(
  cors({
    origin: "http://localhost:5173", // Vite/React exact URL (trailing slash / nathuwa)
    credentials: true,               // Cookies & credentials allow karanna
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// 2. API routes mount (auth.routes.js & jobs.routes.js walin)
app.use("/api/auth", authRoutes);
app.use("/api/jobs", jobsRoutes);

// 3. Static public folder + SPA Fallback (danata comment karala thiyenne)
// const clientDistDir = path.resolve(__dirname, "../../frontend/dist");
// app.use(express.static(clientDistDir));
// app.get("*", (req, res, next) => {
//   if (req.path.startsWith("/api/")) return next();
//   res.sendFile(path.join(clientDistDir, "index.html"));
// });

// 4. 404 + Centralized Error Middleware
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use(errorMiddleware);

app.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
});