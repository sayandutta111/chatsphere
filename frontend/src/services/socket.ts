import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export const getOrCreateSocket = (): Socket => {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_SOCKET_URL as string, {
      withCredentials: true,
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }

  return socket;
};

export const connectSocket = (): Socket => {
  const instance = getOrCreateSocket();

  if (!instance.connected) {
    instance.connect();
  }

  return instance;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
