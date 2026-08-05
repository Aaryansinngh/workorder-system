const express = require("express");
const { createEquipment, listEquipment } = require("../controllers/equipmentController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.post("/", requireRole("SUPERVISOR", "ADMIN"), createEquipment);
router.get("/", listEquipment);

module.exports = router;
