require("dotenv").config();

const http = require("http");
const { Server } = require("socket.io");

const app = require("./app");
const connectDB = require("./config/database");
const { connectRedis } = require("./config/redis");
const sessionMiddleware = require("./config/session");
const registerChatSocket = require("./sockets/chatSocket");
const User = require("./models/User");
const PORT = process.env.PORT || 5001;

// Create HTTP server
const server = http.createServer(app);

const allowedOrigins = String(process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

// Create Socket.IO server
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  },
});

// Share the SAME session middleware with Socket.IO
io.engine.use(sessionMiddleware);

// Socket authentication middleware
io.use((socket, next) => {
  const session = socket.request.session;

  if (!session || !session.user) {
    return next(new Error("Unauthorized"));
  }

  next();
});

// Make io accessible to future controllers
app.set("io", io);
registerChatSocket(io);
const startServer = async () => {
  try {
    if (!process.env.MONGODB_URI || !process.env.SESSION_SECRET) {
      throw new Error("Required environment variables are missing");
    }

    await connectDB();
    await User.updateMany({ isOnline: true }, { $set: { isOnline: false } });
    await connectRedis();

    server.listen(PORT, () => {
      console.log(`ChatSphere server running on port ${PORT}`);
      console.log("Socket.IO server initialized");
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
