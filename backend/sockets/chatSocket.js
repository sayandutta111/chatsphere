const mongoose = require("mongoose");

const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const User = require("../models/User");

const userSockets = new Map();

function extractConversationId(payload) {
  if (typeof payload === "string") return payload;
  return payload?.conversationId;
}

async function verifyParticipant(conversationId, userId) {
  if (!mongoose.isValidObjectId(conversationId)) {
    return null;
  }

  return Conversation.findOne({
    _id: conversationId,
    participants: userId,
  })
    .select("_id participants")
    .lean();
}

const registerChatSocket = (io) => {
  io.on("connection", (socket) => {
    const sessionUser = socket.request.session?.user;
    if (!sessionUser?._id) return;

    const userId = sessionUser._id.toString();
    const userName = sessionUser.name || "";

    socket.join(`user:${userId}`);

    let sockets = userSockets.get(userId);
    const isFirstConnection = !sockets || sockets.size === 0;
    if (!sockets) {
      sockets = new Set();
      userSockets.set(userId, sockets);
    }
    sockets.add(socket.id);

    if (isFirstConnection) {
      User.updateOne({ _id: userId }, { $set: { isOnline: true } }).catch(
        (err) => console.error("Failed to mark user online:", err.message),
      );
      io.emit("user_online", { userId });
    }

    socket.emit("online_users", {
      userIds: Array.from(userSockets.keys()),
    });

    socket.on("get_online_users", () => {
      socket.emit("online_users", {
        userIds: Array.from(userSockets.keys()),
      });
    });

    // JOIN CONVERSATION
    socket.on("join_conversation", async (data, callback) => {
      try {
        const conversationId = extractConversationId(data);
        const conversation = await verifyParticipant(conversationId, userId);

        if (!conversation) {
          return callback?.({
            success: false,
            message: mongoose.isValidObjectId(conversationId)
              ? "Conversation not found"
              : "Invalid conversation ID",
          });
        }

        await socket.join(`conversation:${conversationId}`);

        callback?.({
          success: true,
          message: "Joined conversation successfully",
        });
      } catch (error) {
        console.error("Join conversation error:", error.message);
        callback?.({
          success: false,
          message: "Unable to join conversation",
        });
      }
    });

    // LEAVE CONVERSATION
    socket.on("leave_conversation", async (data, callback) => {
      const conversationId = extractConversationId(data);

      if (!mongoose.isValidObjectId(conversationId)) {
        return callback?.({
          success: false,
          message: "Invalid conversation ID",
        });
      }

      await socket.leave(`conversation:${conversationId}`);
      callback?.({ success: true });
    });

    // TYPING INDICATORS
    socket.on("typing", async (data) => {
      try {
        const conversationId = extractConversationId(data);
        const conversation = await verifyParticipant(conversationId, userId);
        if (!conversation) return;

        socket.to(`conversation:${conversationId}`).emit("user_typing", {
          conversationId,
          userId,
          userName,
        });
      } catch (error) {
        console.error("Typing event error:", error.message);
      }
    });

    socket.on("stop_typing", async (data) => {
      try {
        const conversationId = extractConversationId(data);
        const conversation = await verifyParticipant(conversationId, userId);
        if (!conversation) return;

        socket.to(`conversation:${conversationId}`).emit("user_stop_typing", {
          conversationId,
          userId,
        });
      } catch (error) {
        console.error("Stop typing event error:", error.message);
      }
    });

    // DELIVERY RECEIPT
    socket.on("message_delivered", async (data) => {
      try {
        const conversationId = data?.conversationId;
        const messageId = data?.messageId;

        if (!mongoose.isValidObjectId(messageId)) return;

        const conversation = await verifyParticipant(conversationId, userId);
        if (!conversation) return;

        const result = await Message.updateOne(
          {
            _id: messageId,
            conversation: conversationId,
            sender: { $ne: userId },
            deliveredTo: { $ne: userId },
          },
          {
            $addToSet: { deliveredTo: userId },
          },
        );

        if (result.modifiedCount > 0) {
          io.to(`conversation:${conversationId}`).emit(
            "message_status_updated",
            {
              conversationId,
              messageIds: [messageId],
              deliveredToUserId: userId,
            },
          );
        }
      } catch (error) {
        console.error("Message delivered error:", error.message);
      }
    });

    // READ RECEIPTS
    const handleMarkRead = async (data) => {
      try {
        const conversationId = data?.conversationId;
        const messageId = data?.messageId;

        const conversation = await verifyParticipant(conversationId, userId);
        if (!conversation) return;

        const filter = {
          conversation: conversationId,
          sender: { $ne: userId },
          readBy: { $ne: userId },
          isDeleted: false,
        };

        if (messageId) {
          if (!mongoose.isValidObjectId(messageId)) return;
          filter._id = messageId;
        }

        const unreadMessages = await Message.find(filter).select("_id").lean();
        if (unreadMessages.length === 0) return;

        const messageIds = unreadMessages.map((m) => m._id.toString());

        await Message.updateMany(
          { _id: { $in: messageIds } },
          {
            $addToSet: {
              readBy: userId,
              deliveredTo: userId,
            },
          },
        );

        io.to(`conversation:${conversationId}`).emit("message_status_updated", {
          conversationId,
          messageIds,
          readByUserId: userId,
          deliveredToUserId: userId,
        });
      } catch (error) {
        console.error("Mark messages read error:", error.message);
      }
    };

    socket.on("mark_messages_read", handleMarkRead);
    socket.on("message_read", handleMarkRead);

    // DISCONNECT & PRESENCE CLEANUP
    socket.on("disconnect", () => {
      const activeSockets = userSockets.get(userId);
      if (!activeSockets) return;

      activeSockets.delete(socket.id);
      if (activeSockets.size === 0) {
        userSockets.delete(userId);
        User.updateOne({ _id: userId }, { $set: { isOnline: false } }).catch(
          (err) => console.error("Failed to mark user offline:", err.message),
        );
        io.emit("user_offline", { userId });
      }
    });
  });
};

module.exports = registerChatSocket;
module.exports.isUserOnline = (userId) => {
  const sockets = userSockets.get(String(userId));
  return Boolean(sockets && sockets.size > 0);
};
