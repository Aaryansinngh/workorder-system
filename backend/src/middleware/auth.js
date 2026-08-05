const jwt = require("jsonwebtoken");

/**
 * REQ-AUTH-1 / REQ-AUTH-3: verifies the JWT on every protected request.
 * This is the server-side enforcement — the SRS is explicit that
 * client-side UI hiding is not sufficient on its own (Section 2.5).
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required." });
  }

  const token = header.split(" ")[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { id, role, email }
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired session." });
  }
}

/**
 * REQ-AUTH-2 / REQ-AUTH-3: role-based authorization.
 * Usage: requireRole("SUPERVISOR", "ADMIN")
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "You do not have permission to perform this action." });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
