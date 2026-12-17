const express = require("express");
const upload = require("../middleware/upload");
const authenticate = require("../middleware/authenticate");
const {
  register,
  login,
  getUser,
  getAttempts,
  getLockStatus
} = require("../controllers/authController");

const router = express.Router();

router.post("/register", upload.single("user_image"), register);
router.post("/login", upload.single("user_image"), login);
router.get("/user/:userId", authenticate, getUser);
router.get("/attempts/:userId", authenticate, getAttempts);
router.get("/lock-status/:email", authenticate, getLockStatus);

module.exports = router;
