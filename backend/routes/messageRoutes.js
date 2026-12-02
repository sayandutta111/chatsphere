const express = require("express");
const router = express.Router();

const isAuthenticated = require("../middleware/isAuthenticated");
const upload = require("../middleware/upload");

const {
  sendMessage,
  sendAttachment,
  getMessages,
  deleteMessage,
} = require("../controllers/messageController");

router.use(isAuthenticated);

router.post("/", sendMessage);
router.post(
  "/:conversationId/attachments",
  upload.single("file"),
  sendAttachment,
);
router.post("/:conversationId", sendMessage);

router.get("/:conversationId", getMessages);
router.delete("/:messageId", deleteMessage);

module.exports = router;
