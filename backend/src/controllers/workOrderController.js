const { z } = require("zod");
const prisma = require("../config/prisma");
const { logAction } = require("../utils/audit");
const { computePriorityScore } = require("../utils/priorityScore");

const VALID_STATUSES = ["CREATED", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "APPROVED", "CLOSED"];

const createSchema = z.object({
  equipmentId: z.string().uuid(),
  assignedToId: z.string().uuid(),
  taskDescription: z.string().min(1),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  deadline: z.string().datetime().or(z.string().min(1)), // accept ISO string
});

const updateSchema = z.object({
  assignedToId: z.string().uuid().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  status: z.enum(VALID_STATUSES).optional(),
  deadline: z.string().min(1).optional(),
  taskDescription: z.string().min(1).optional(),
});

// REQ-WO-1, REQ-WO-2: create work order + auto-generate its Job Card.
// Business rule (SRS 5.5): only Supervisors (and Admins) create work orders.
async function createWorkOrder(req, res) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input.", details: parsed.error.flatten() });
  }
  const { equipmentId, assignedToId, taskDescription, priority, deadline } = parsed.data;

  const [equipment, assignee] = await Promise.all([
    prisma.equipment.findUnique({ where: { id: equipmentId } }),
    prisma.user.findUnique({ where: { id: assignedToId } }),
  ]);
  if (!equipment) return res.status(400).json({ error: "Equipment not found." });
  if (!assignee || assignee.role !== "WORKER") {
    return res.status(400).json({ error: "Assigned user must be an active Worker." });
  }

  const priorityScore = computePriorityScore({
    deadline,
    manualPriority: priority,
  });

  // Create the work order and its job card together (REQ-WO-2: exactly one job card per work order)
  const workOrder = await prisma.$transaction(async (tx) => {
    const wo = await tx.workOrder.create({
      data: {
        equipmentId,
        assignedToId,
        createdById: req.user.id,
        taskDescription,
        priority,
        priorityScore,
        deadline: new Date(deadline),
        status: "ASSIGNED",
      },
    });
    await tx.jobCard.create({ data: { workOrderId: wo.id } });
    return wo;
  });

  await logAction({
    userId: req.user.id,
    workOrderId: workOrder.id,
    action: "WORK_ORDER_CREATED",
    details: `assignedTo=${assignedToId}`,
  });

  // REQ-WO-5: real-time push to the assigned worker
  const io = req.app.get("io");
  io.emit("work_order:created", { workOrderId: workOrder.id, assignedToId });

  const full = await prisma.workOrder.findUnique({
    where: { id: workOrder.id },
    include: { equipment: true, assignedTo: true, jobCard: true },
  });
  return res.status(201).json(full);
}

// REQ-WO-3, REQ-WO-4, REQ-WO-5, REQ-WO-7
async function updateWorkOrder(req, res) {
  const { id } = req.params;
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input.", details: parsed.error.flatten() });
  }

  const existing = await prisma.workOrder.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Work order not found." });

  if (existing.status === "CLOSED") {
    // Section 5.2: closed work orders are not editable; corrections must be new audit entries.
    return res.status(400).json({ error: "Closed work orders cannot be modified." });
  }

  const data = { ...parsed.data };
  if (data.deadline) data.deadline = new Date(data.deadline);
  if (data.status === "CLOSED") data.closedAt = new Date();

  // Recompute the rule-based priority score if deadline or priority changed
  if (data.deadline || data.priority) {
    data.priorityScore = computePriorityScore({
      deadline: data.deadline || existing.deadline,
      manualPriority: data.priority || existing.priority,
    });
  }

  const updated = await prisma.workOrder.update({ where: { id }, data });

  await logAction({
    userId: req.user.id,
    workOrderId: id,
    action: "WORK_ORDER_UPDATED",
    details: JSON.stringify(parsed.data),
  });

  const io = req.app.get("io");
  io.emit("work_order:updated", { workOrderId: id, changes: parsed.data });

  return res.json(updated);
}

// REQ-WO-6: filter/search
async function listWorkOrders(req, res) {
  const { status, equipmentId, priority, assignedToId } = req.query;

  const where = {};
  if (status) where.status = status;
  if (equipmentId) where.equipmentId = equipmentId;
  if (priority) where.priority = priority;
  if (assignedToId) where.assignedToId = assignedToId;

  // Workers only see their own assigned work orders; other roles see everything.
  if (req.user.role === "WORKER") {
    where.assignedToId = req.user.id;
  }

  const workOrders = await prisma.workOrder.findMany({
    where,
    include: { equipment: true, assignedTo: true, jobCard: true },
    orderBy: [{ priorityScore: "desc" }, { deadline: "asc" }],
  });
  return res.json(workOrders);
}

async function getWorkOrder(req, res) {
  const { id } = req.params;
  const workOrder = await prisma.workOrder.findUnique({
    where: { id },
    include: { equipment: true, assignedTo: true, createdBy: true, jobCard: true },
  });
  if (!workOrder) return res.status(404).json({ error: "Work order not found." });

  if (req.user.role === "WORKER" && workOrder.assignedToId !== req.user.id) {
    return res.status(403).json({ error: "You do not have permission to view this work order." });
  }
  return res.json(workOrder);
}

module.exports = { createWorkOrder, updateWorkOrder, listWorkOrders, getWorkOrder };
