const { z } = require("zod");
const prisma = require("../config/prisma");

const createSchema = z.object({
  name: z.string().min(1),
  location: z.string().optional(),
});

// Supporting entity for Work Orders (SRS Appendix B). Not a dedicated SRS
// module on its own, but Supervisors/Admins need to register equipment
// before work orders can reference it.
async function createEquipment(req, res) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input.", details: parsed.error.flatten() });
  }
  const equipment = await prisma.equipment.create({ data: parsed.data });
  return res.status(201).json(equipment);
}

async function listEquipment(req, res) {
  const equipment = await prisma.equipment.findMany({ orderBy: { name: "asc" } });
  return res.json(equipment);
}

module.exports = { createEquipment, listEquipment };
