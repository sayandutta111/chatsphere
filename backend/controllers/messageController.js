const mongoose = require("mongoose");

const Message = require("../models/Message");
const Conversation = require("../models/Conversation");
const {
  getPublicUploadUrl,
  removeLocalFile,
  deleteUploadByUrl,
} = require("../services/storageService");

function emitToConversationAndParticipants(
  io,
  conversation,
  event,
  payload,
) {
  if (!io) return;

  const roomName = `conversation:${conversation._id.toString()}`;
  let emitter = io.to(roomName);

  for (const participantId of conversation.participants) {
    emitter = emitter.to(`user:${participantId.toString()}`);
  }

  emitter.emit(event, payload);
}

// SEND MESSAGE
const sendMessage = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const conversationId =
      req.body?.conversationId || req.params?.conversationId;
    const { content } = req.body;

    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (
      typeof content !== "string" ||
      !content.trim() ||
      content.trim().length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "Message must contain 1 to 5000 characters",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const message = await Message.create({
      conversation: conversationId,
      sender: userId,
      content: content.trim(),
      messageType: "text",
      readBy: [userId],
    });

    await Conversation.updateOne(
      { _id: conversationId },
      {
        $set: {
          lastMessage: message._id,
          lastMessageAt: message.createdAt,
        },
      },
    );

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name email avatar")
      .lean();

    emitToConversationAndParticipants(
      req.app.get("io"),
      conversation,
      "new_message",
      populatedMessage,
    );

    res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: populatedMessage,
    });
  } catch (error) {
    next(error);
  }
};

// SEND ATTACHMENT MESSAGE
const sendAttachment = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const { conversationId } = req.params;

    if (!mongoose.isValidObjectId(conversationId)) {
      removeLocalFile(req.file?.path);
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Attachment file is required",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    });

    if (!conversation) {
      removeLocalFile(req.file.path);
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isImage = req.file.mimetype.startsWith("image/");
    const caption =
      typeof req.body?.content === "string" ? req.body.content.trim() : "";

    const message = await Message.create({
      conversation: conversationId,
      sender: userId,
      content: caption,
      messageType: isImage ? "image" : "file",
      attachment: {
        url: getPublicUploadUrl(req.file.filename),
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
      readBy: [userId],
    });

    await Conversation.updateOne(
      { _id: conversationId },
      {
        $set: {
          lastMessage: message._id,
          lastMessageAt: message.createdAt,
        },
      },
    );

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name email avatar")
      .lean();

    emitToConversationAndParticipants(
      req.app.get("io"),
      conversation,
      "new_message",
      populatedMessage,
    );

    res.status(201).json({
      success: true,
      message: populatedMessage,
      data: populatedMessage,
    });
  } catch (error) {
    removeLocalFile(req.file?.path);
    next(error);
  }
};

// GET MESSAGE HISTORY
const getMessages = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const { conversationId } = req.params;

    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    const skip = (page - 1) * limit;

    const [messages, totalMessages] = await Promise.all([
      Message.find({
        conversation: conversationId,
        isDeleted: false,
      })
        .populate("sender", "name email avatar")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Message.countDocuments({
        conversation: conversationId,
        isDeleted: false,
      }),
    ]);

    res.status(200).json({
      success: true,
      messages,
      pagination: {
        page,
        limit,
        totalMessages,
        totalPages: Math.ceil(totalMessages / limit),
        hasMore: skip + messages.length < totalMessages,
      },
    });
  } catch (error) {
    next(error);
  }
};

// DELETE OWN MESSAGE
const deleteMessage = async (req, res, next) => {
  try {
    const userId = req.session.user._id.toString();
    const { messageId } = req.params;

    if (!mongoose.isValidObjectId(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      isDeleted: false,
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    if (message.sender.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own messages",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    message.isDeleted = true;
    await message.save();

    if (message.attachment?.url) {
      deleteUploadByUrl(message.attachment.url);
    }

    let nextLastMessage = null;
    if (
      conversation.lastMessage &&
      conversation.lastMessage.toString() === message._id.toString()
    ) {
      const previous = await Message.findOne({
        conversation: conversation._id,
        isDeleted: false,
      })
        .sort({ createdAt: -1, _id: -1 })
        .select("_id content sender messageType attachment createdAt")
        .lean();

      await Conversation.updateOne(
        { _id: conversation._id },
        {
          $set: {
            lastMessage: previous ? previous._id : null,
            lastMessageAt: previous ? previous.createdAt : null,
          },
        },
      );

      nextLastMessage = previous || null;
    } else if (conversation.lastMessage) {
      nextLastMessage = await Message.findById(conversation.lastMessage)
        .select("_id content sender messageType attachment createdAt")
        .lean();
    }

    emitToConversationAndParticipants(
      req.app.get("io"),
      conversation,
      "message_deleted",
      {
        conversationId: conversation._id.toString(),
        messageId: message._id.toString(),
        lastMessage: nextLastMessage,
      },
    );

    res.status(200).json({
      success: true,
      message: "Message deleted successfully",
      messageId: message._id.toString(),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  sendMessage,
  sendAttachment,
  getMessages,
  deleteMessage,
};
