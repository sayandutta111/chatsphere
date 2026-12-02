const session = require("express-session");
const RedisStore = require("connect-redis").default;
const { redis } = require("./redis");

const isProduction = process.env.NODE_ENV === "production";
const sameSitePolicy =
  process.env.COOKIE_SAME_SITE || (isProduction ? "none" : "lax");

const sessionMiddleware = session({
  store: new RedisStore({
    client: redis,
    prefix: "chatsphere:session:",
  }),

  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,

  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: sameSitePolicy,
    maxAge: 24 * 60 * 60 * 1000,
  },
});

module.exports = sessionMiddleware;
