const express = require("express");
const router = express.Router();

const isAuthenticated = require("../middleware/isAuthenticated");
const { avatarUpload } = require("../middleware/upload");
const {
  searchUsers,
  updateProfile,
  uploadAvatar,
} = require("../controllers/userController");

router.use(isAuthenticated);

router.get("/", searchUsers);
router.get("/search", searchUsers);
router.patch("/profile", updateProfile);
router.post("/avatar", avatarUpload.single("avatar"), uploadAvatar);

module.exports = router;
