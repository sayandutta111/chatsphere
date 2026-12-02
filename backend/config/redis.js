const { createClient } = require("redis");

const redis = createClient({
  url: process.env.REDIS_URL,
});

redis.on("error", (error) => {
  console.error("Redis error:", error.message);
});

const connectRedis = async () => {
  if (!redis.isOpen) {
    await redis.connect();
  }

  console.log("Redis connected successfully");
};

module.exports = {
  redis,
  connectRedis,
};
