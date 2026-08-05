const express = require("express");
const {
  createWorkOrder,
  updateWorkOrder,
  listWorkOrders,
  getWorkOrder,
} = require("../controllers/workOrderController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth); // every work order route requires a logged-in user

// Business rule (SRS Section 5.5): only Supervisors/Admins create or reassign work orders.
router.post("/", requireRole("SUPERVISOR", "ADMIN"), createWorkOrder);
router.patch("/:id", requireRole("SUPERVISOR", "ADMIN"), updateWorkOrder);

// All roles can list/view (list is scoped to own assignments for Workers — see controller)
router.get("/", listWorkOrders);
router.get("/:id", getWorkOrder);

module.exports = router;
