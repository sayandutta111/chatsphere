const express = require("express");
const router = express.Router();

const isAuthenticated = require("../middleware/isAuthenticated");

const {
  createOrGetConversation,
  createGroupConversation,
  addGroupMembers,
  removeGroupMember,
  updateGroupInfo,
  getMyConversations,
  getConversationById,
} = require("../controllers/conversationController");

router.use(isAuthenticated);

router.post("/", createOrGetConversation);
router.post("/group", createGroupConversation);
router.get("/", getMyConversations);
router.get("/:conversationId", getConversationById);
router.patch("/:conversationId", updateGroupInfo);
router.post("/:conversationId/members", addGroupMembers);
router.delete("/:conversationId/members/:memberId", removeGroupMember);

module.exports = router;
