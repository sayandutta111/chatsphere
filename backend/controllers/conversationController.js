const mongoose = require("mongoose");
const User = require("../models/User");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { isUserOnline } = require("../sockets/chatSocket");

const PARTICIPANT_FIELDS = "name email avatar bio isOnline";
const LAST_MESSAGE_FIELDS =
  "content sender messageType attachment createdAt readBy deliveredTo";

function populateConversationQuery(query) {
  return query
    .populate("participants", PARTICIPANT_FIELDS)
    .populate("groupAdmin", PARTICIPANT_FIELDS)
    .populate({
      path: "lastMessage",
      select: LAST_MESSAGE_FIELDS,
    });
}

function emitToParticipants(io, participantIds, event, payload) {
  if (!io) return;
  for (const pid of participantIds) {
    io.to(`user:${pid.toString()}`).emit(event, payload);
  }
}

const createOrGetConversation = async (req, res, next) => {
  try {
    const currentUserId = req.session.user._id;
    const { recipientId } = req.body;

    if (!mongoose.isValidObjectId(recipientId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid recipient ID",
      });
    }

    if (currentUserId.toString() === recipientId) {
      return res.status(400).json({
        success: false,
        message: "You cannot start a conversation with yourself",
      });
    }

    const recipient = await User.findById(recipientId).select(
      "_id name email avatar bio isOnline",
    );

    if (!recipient) {
      return res.status(404).json({
        success: false,
        message: "Recipient not found",
      });
    }

    const participantIds = [
      currentUserId.toString(),
      recipientId.toString(),
    ].sort();

    const directKey = participantIds.join(":");

    let conversation = await populateConversationQuery(
      Conversation.findOne({
        directKey,
        type: "direct",
      }),
    );

    if (!conversation) {
      try {
        conversation = await Conversation.create({
          participants: participantIds,
          type: "direct",
          directKey,
        });
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }
      }

      conversation = await populateConversationQuery(
        Conversation.findOne({
          directKey,
          type: "direct",
        }),
      );

      if (conversation) {
        emitToParticipants(
          req.app.get("io"),
          participantIds,
          "conversation_created",
          conversation,
        );
      }
    }

    res.status(200).json({
      success: true,
      message: "Conversation retrieved successfully",
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

const createGroupConversation = async (req, res, next) => {
  try {
    const currentUserId = req.session.user._id.toString();
    const { groupName, participantIds } = req.body;

    if (typeof groupName !== "string" || !groupName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Group name is required",
      });
    }

    const trimmedGroupName = groupName.trim();
    if (trimmedGroupName.length < 2 || trimmedGroupName.length > 80) {
      return res.status(400).json({
        success: false,
        message: "Group name must be between 2 and 80 characters",
      });
    }

    if (!Array.isArray(participantIds) || participantIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Select at least one participant for the group",
      });
    }

    const normalizedIds = [];
    const seen = new Set();

    for (const rawId of participantIds) {
      if (typeof rawId !== "string" || !mongoose.isValidObjectId(rawId)) {
        return res.status(400).json({
          success: false,
          message: "One or more participant IDs are invalid",
        });
      }

      if (seen.has(rawId)) {
        return res.status(400).json({
          success: false,
          message: "Duplicate participant IDs are not allowed",
        });
      }

      if (rawId === currentUserId) {
        return res.status(400).json({
          success: false,
          message: "Group creator is automatically added as a participant",
        });
      }

      seen.add(rawId);
      normalizedIds.push(rawId);
    }

    const existingUsers = await User.find({
      _id: { $in: normalizedIds },
    }).select("_id");

    if (existingUsers.length !== normalizedIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more selected participants were not found",
      });
    }

    const allParticipants = [currentUserId, ...normalizedIds];

    const created = await Conversation.create({
      participants: allParticipants,
      type: "group",
      groupName: trimmedGroupName,
      groupAdmin: currentUserId,
    });

    const conversation = await populateConversationQuery(
      Conversation.findById(created._id),
    );

    if (conversation) {
      emitToParticipants(
        req.app.get("io"),
        allParticipants,
        "conversation_created",
        conversation,
      );
    }

    res.status(201).json({
      success: true,
      message: "Group conversation created successfully",
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

const addGroupMembers = async (req, res, next) => {
  try {
    const currentUserId = req.session.user._id.toString();
    const { conversationId } = req.params;
    const { participantIds } = req.body;

    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (!Array.isArray(participantIds) || participantIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one user ID to add",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation || conversation.type !== "group") {
      return res.status(404).json({
        success: false,
        message: "Group conversation not found",
      });
    }

    if (
      !conversation.groupAdmin ||
      conversation.groupAdmin.toString() !== currentUserId
    ) {
      return res.status(403).json({
        success: false,
        message: "Only the group admin can add members",
      });
    }

    const existingSet = new Set(
      conversation.participants.map((p) => p.toString()),
    );
    const toAdd = [];
    const seen = new Set();

    for (const rawId of participantIds) {
      if (typeof rawId !== "string" || !mongoose.isValidObjectId(rawId)) {
        return res.status(400).json({
          success: false,
          message: "One or more participant IDs are invalid",
        });
      }
      if (seen.has(rawId)) {
        return res.status(400).json({
          success: false,
          message: "Duplicate participant IDs are not allowed",
        });
      }
      seen.add(rawId);
      if (!existingSet.has(rawId)) {
        toAdd.push(rawId);
      }
    }

    if (toAdd.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Selected users are already members of this group",
      });
    }

    const validUsers = await User.find({ _id: { $in: toAdd } }).select("_id");
    if (validUsers.length !== toAdd.length) {
      return res.status(404).json({
        success: false,
        message: "One or more users were not found",
      });
    }

    await Conversation.updateOne(
      { _id: conversationId },
      { $addToSet: { participants: { $each: toAdd } } },
    );

    const updated = await populateConversationQuery(
      Conversation.findById(conversationId),
    );

    if (updated) {
      const io = req.app.get("io");
      emitToParticipants(
        io,
        updated.participants.map((p) => p._id),
        "conversation_updated",
        updated,
      );
      emitToParticipants(io, toAdd, "conversation_created", updated);
    }

    res.status(200).json({
      success: true,
      message: "Members added successfully",
      conversation: updated,
    });
  } catch (error) {
    next(error);
  }
};

const removeGroupMember = async (req, res, next) => {
  try {
    const currentUserId = req.session.user._id.toString();
    const { conversationId, memberId } = req.params;

    if (
      !mongoose.isValidObjectId(conversationId) ||
      !mongoose.isValidObjectId(memberId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation or member ID",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation || conversation.type !== "group") {
      return res.status(404).json({
        success: false,
        message: "Group conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (p) => p.toString() === currentUserId,
    );

    if (!isParticipant) {
      return res.status(404).json({
        success: false,
        message: "Group conversation not found",
      });
    }

    const isAdmin =
      conversation.groupAdmin &&
      conversation.groupAdmin.toString() === currentUserId;
    const isSelfLeave = memberId === currentUserId;

    if (!isAdmin && !isSelfLeave) {
      return res.status(403).json({
        success: false,
        message: "Only the group admin can remove other members",
      });
    }

    if (
      conversation.groupAdmin &&
      conversation.groupAdmin.toString() === memberId
    ) {
      return res.status(400).json({
        success: false,
        message: "Group admin cannot be removed from the group",
      });
    }

    const memberExists = conversation.participants.some(
      (p) => p.toString() === memberId,
    );

    if (!memberExists) {
      return res.status(404).json({
        success: false,
        message: "Member is not in this group",
      });
    }

    await Conversation.updateOne(
      { _id: conversationId },
      { $pull: { participants: memberId } },
    );

    const updated = await populateConversationQuery(
      Conversation.findById(conversationId),
    );

    const io = req.app.get("io");
    if (io) {
      if (updated) {
        emitToParticipants(
          io,
          updated.participants.map((p) => p._id),
          "conversation_updated",
          updated,
        );
      }
      io.to(`user:${memberId}`).emit("conversation_removed", {
        conversationId,
      });
      io.in(`user:${memberId}`).socketsLeave(`conversation:${conversationId}`);
    }

    res.status(200).json({
      success: true,
      message: isSelfLeave
        ? "You left the group"
        : "Member removed successfully",
      conversation: updated,
    });
  } catch (error) {
    next(error);
  }
};

const updateGroupInfo = async (req, res, next) => {
  try {
    const currentUserId = req.session.user._id.toString();
    const { conversationId } = req.params;
    const { groupName } = req.body;

    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (typeof groupName !== "string" || !groupName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Group name is required",
      });
    }

    const trimmedName = groupName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      return res.status(400).json({
        success: false,
        message: "Group name must be between 2 and 80 characters",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation || conversation.type !== "group") {
      return res.status(404).json({
        success: false,
        message: "Group conversation not found",
      });
    }

    if (
      !conversation.groupAdmin ||
      conversation.groupAdmin.toString() !== currentUserId
    ) {
      return res.status(403).json({
        success: false,
        message: "Only the group admin can update group info",
      });
    }

    conversation.groupName = trimmedName;
    await conversation.save();

    const updated = await populateConversationQuery(
      Conversation.findById(conversationId),
    );

    if (updated) {
      emitToParticipants(
        req.app.get("io"),
        updated.participants.map((p) => p._id),
        "conversation_updated",
        updated,
      );
    }

    res.status(200).json({
      success: true,
      message: "Group updated successfully",
      conversation: updated,
    });
  } catch (error) {
    next(error);
  }
};

const getMyConversations = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const conversations = await populateConversationQuery(
      Conversation.find({
        participants: userId,
      }).sort({ lastMessageAt: -1, updatedAt: -1 }),
    ).lean();

    const conversationIds = conversations.map((c) => c._id);

    let unreadMap = new Map();
    if (conversationIds.length > 0) {
      const unreadCounts = await Message.aggregate([
        {
          $match: {
            conversation: { $in: conversationIds },
            sender: { $ne: userObjectId },
            readBy: { $ne: userObjectId },
            isDeleted: false,
          },
        },
        {
          $group: {
            _id: "$conversation",
            count: { $sum: 1 },
          },
        },
      ]);

      unreadMap = new Map(
        unreadCounts.map((item) => [item._id.toString(), item.count]),
      );
    }

    const hydrated = conversations.map((conv) => ({
      ...conv,
      participants: conv.participants.map((participant) => ({
        ...participant,
        isOnline: isUserOnline(participant._id),
      })),
      unreadCount: unreadMap.get(conv._id.toString()) || 0,
    }));

    res.status(200).json({
      success: true,
      count: hydrated.length,
      conversations: hydrated,
    });
  } catch (error) {
    next(error);
  }
};

const getConversationById = async (req, res, next) => {
  try {
    const { conversationId } = req.params;
    const userId = req.session.user._id;

    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await populateConversationQuery(
      Conversation.findOne({
        _id: conversationId,
        participants: userId,
      }),
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    res.status(200).json({
      success: true,
      conversation,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOrGetConversation,
  createGroupConversation,
  addGroupMembers,
  removeGroupMember,
  updateGroupInfo,
  getMyConversations,
  getConversationById,
};
