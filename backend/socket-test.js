const { io } = require("socket.io-client");

const socket = io("http://localhost:5001", {
  transports: ["websocket"],
});

socket.on("connect", () => {
  console.log("Connected:", socket.id);
});

socket.on("connect_error", (error) => {
  console.log("Connection rejected:", error.message);
});
