const User = require("../models/User");
const { isUserOnline } = require("../sockets/chatSocket");
const {
  getPublicUploadUrl,
  removeLocalFile,
  deleteUploadByUrl,
} = require("../services/storageService");

const searchUsers = async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim();

    if (search.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Search must be 50 characters or fewer",
      });
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter = {
      _id: { $ne: req.session.user._id },
    };

    if (search.length > 0) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select("name email avatar bio isOnline")
        .sort({ isOnline: -1, name: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const hydratedUsers = users.map((u) => ({
      ...u,
      isOnline: isUserOnline(u._id),
    }));

    res.status(200).json({
      success: true,
      count: hydratedUsers.length,
      users: hydratedUsers,
      pagination: {
        page,
        limit,
        totalUsers,
        totalPages: Math.ceil(totalUsers / limit),
        hasMore: skip + users.length < totalUsers,
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const userId = req.session.user._id;
    const { name, bio } = req.body;

    const updates = {};

    if (name !== undefined) {
      if (typeof name !== "string") {
        return res.status(400).json({
          success: false,
          message: "Name must be a valid string",
        });
      }

      const trimmedName = name.trim();
      if (trimmedName.length < 2 || trimmedName.length > 50) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 2 and 50 characters",
        });
      }

      updates.name = trimmedName;
    }

    if (bio !== undefined) {
      if (typeof bio !== "string") {
        return res.status(400).json({
          success: false,
          message: "Bio must be a valid string",
        });
      }

      const trimmedBio = bio.trim();
      if (trimmedBio.length > 200) {
        return res.status(400).json({
          success: false,
          message: "Bio must be 200 characters or fewer",
        });
      }

      updates.bio = trimmedBio;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No profile fields provided to update",
      });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updates },
      { new: true, runValidators: true },
    )
      .select("_id name email avatar bio isOnline")
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    req.session.user = {
      ...req.session.user,
      name: user.name,
      bio: user.bio || "",
    };

    req.session.save((saveError) => {
      if (saveError) return next(saveError);

      const io = req.app.get("io");
      if (io) {
        io.emit("user_updated", {
          _id: user._id.toString(),
          name: user.name,
          avatar: user.avatar || "",
          bio: user.bio || "",
        });
      }

      res.status(200).json({
        success: true,
        message: "Profile updated successfully",
        user,
      });
    });
  } catch (error) {
    next(error);
  }
};

const uploadAvatar = async (req, res, next) => {
  try {
    const userId = req.session.user._id;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Avatar image file is required",
      });
    }

    const existingUser = await User.findById(userId).select("avatar").lean();
    if (!existingUser) {
      removeLocalFile(req.file.path);
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const avatarUrl = getPublicUploadUrl(req.file.filename);

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { avatar: avatarUrl } },
      { new: true },
    )
      .select("_id name email avatar bio isOnline")
      .lean();

    if (existingUser.avatar && existingUser.avatar !== avatarUrl) {
      deleteUploadByUrl(existingUser.avatar);
    }

    req.session.user = {
      ...req.session.user,
      avatar: avatarUrl,
    };

    req.session.save((saveError) => {
      if (saveError) return next(saveError);

      const io = req.app.get("io");
      if (io) {
        io.emit("user_updated", {
          _id: user._id.toString(),
          name: user.name,
          avatar: user.avatar || "",
          bio: user.bio || "",
        });
      }

      res.status(200).json({
        success: true,
        message: "Avatar updated successfully",
        user,
      });
    });
  } catch (error) {
    removeLocalFile(req.file?.path);
    next(error);
  }
};

module.exports = {
  searchUsers,
  updateProfile,
  uploadAvatar,
};
