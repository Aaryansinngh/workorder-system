const express = require("express");
const { register, login, me } = require("../controllers/authController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// REQ-AUTH-4: only Administrators create accounts in the intended workflow.
// Guarded here rather than left open — flip this if you want public signup.
router.post("/register", requireAuth, requireRole("ADMIN"), register);

// One-time bootstrap route: only works when zero users exist yet (first Admin).
// Remove or disable after your first Administrator account is created.
router.post("/bootstrap-admin", async (req, res, next) => {
  const prisma = require("../config/prisma");
  const count = await prisma.user.count();
  if (count > 0) {
    return res.status(403).json({ error: "Bootstrap already used. Ask an existing Admin to create your account." });
  }
  req.body.role = "ADMIN";
  const { register: registerFn } = require("../controllers/authController");
  return registerFn(req, res, next);
});

router.post("/login", login);
router.get("/me", requireAuth, me);

module.exports = router;
