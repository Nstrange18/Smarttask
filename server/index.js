import express from "express";
import mongoose from "mongoose";
import "dotenv/config";
import cors from "cors";
import taskRoutes from "./routes/tasksRoutes.js";
import authRoutes from "./routes/authRoutes.js";


const app = express();

// Middleware
app.use(
  cors({
    origin: ["http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5174", "https://smarttask-nu.vercel.app"],
    credentials: true,
  })
);

app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);

app.get("/api/health", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});

const local = process.env.SMARTTASK_LOCAL === "1";
if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
  console.error("Set MONGO_URI and JWT_SECRET before starting SmartTask.");
  process.exit(1);
}
try {
  await mongoose.connect(process.env.MONGO_URI, local ? { serverSelectionTimeoutMS: 5000 } : {});
} catch {
  console.error(local
    ? "MongoDB is unavailable. Run npm run dev:local for a separate local database, or check MONGO_URI in server/.env.local."
    : "MongoDB connection failed. Check MONGO_URI and database access.");
  process.exit(1);
}
const port = Number(process.env.PORT || 5000);
const server = app.listen(port, local ? "127.0.0.1" : undefined, () => {
  console.log(`[server] Database connected. API listening on port ${port}.`);
  process.send?.("ready");
});
server.on("error", error => {
  console.error("Could not start API:", error.code);
  process.exit(1);
});
