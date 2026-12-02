const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const sessionMiddleware = require("./config/session");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const conversationRoutes = require("./routes/conversationRoutes");
const messageRoutes = require("./routes/messageRoutes");
const app = express();

const allowedOrigins = String(process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.set("trust proxy", 1);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

app.use(express.json({ limit: "10kb" }));

app.use(express.urlencoded({ extended: true }));

app.use(sessionMiddleware);

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.use("/api", apiLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);
app.get("/api/health", async (req, res) => {
  try {
    const { redis } = require("./config/redis");
    const mongoose = require("mongoose");

    const redisStatus = await redis.ping();

    res.status(200).json({
      success: true,
      message: "ChatSphere backend is healthy",
      services: {
        server: "running",
        mongodb:
          mongoose.connection.readyState === 1 ? "connected" : "disconnected",
        redis: redisStatus === "PONG" ? "connected" : "disconnected",
      },
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      message: "A required service is unavailable",
    });
  }
});

app.use((err, _req, res, _next) => {
  if (err && err.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "File size exceeds the 5MB limit"
        : err.message || "File upload failed";
    return res.status(400).json({ success: false, message });
  }

  const statusCode = err?.statusCode || err?.status || 500;
  const message =
    statusCode >= 500
      ? "Internal server error"
      : err?.message || "Request failed";

  if (statusCode >= 500) {
    console.error("Unhandled error:", err);
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
});

module.exports = app;
