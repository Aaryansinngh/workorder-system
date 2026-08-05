const prisma = require("../config/prisma");

/**
 * Central audit-trail writer. Section 5.2 requires an immutable audit trail
 * for work order / job card changes; every mutating action across modules
 * should call this rather than writing to AuditLog directly, so the shape
 * stays consistent.
 */
async function logAction({ userId, workOrderId, action, details }) {
  return prisma.auditLog.create({
    data: { userId, workOrderId, action, details },
  });
}

module.exports = { logAction };
