const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const prisma = require("../config/prisma");

const SALT_ROUNDS = 12; // REQ-AUTH-5: secure, salted hashing

const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters."),
  role: z.enum(["ADMIN", "SUPERVISOR", "WORKER", "INVENTORY_MANAGER"]),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// REQ-AUTH-4: Administrator creates user accounts.
// (Open self-registration is disabled by default — see routes/auth.js;
// flip ALLOW_SELF_REGISTER in .env if you want public signup instead.)
async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input.", details: parsed.error.flatten() });
  }
  const { name, email, password, role } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    // REQ-AUTH-7: don't reveal which field was wrong
    return res.status(400).json({ error: "Unable to create account with the provided details." });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role },
  });

  await prisma.auditLog.create({
    data: { userId: user.id, action: "USER_REGISTERED", details: `role=${role}` },
  });

  return res.status(201).json({
    id: user.id, name: user.name, email: user.email, role: user.role,
  });
}

// REQ-AUTH-1, REQ-AUTH-6, REQ-AUTH-7
async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Email and password are required." });
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  const genericError = { error: "Invalid email or password." }; // REQ-AUTH-7

  if (!user || !user.isActive) {
    await prisma.auditLog.create({ data: { action: "LOGIN_FAILED", details: email } });
    return res.status(401).json(genericError);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    await prisma.auditLog.create({ data: { userId: user.id, action: "LOGIN_FAILED" } });
    return res.status(401).json(genericError);
  }

  const token = jwt.sign(
    { id: user.id, role: user.role, email: user.email, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: "8h" } // Section 5.3: sessions expire after inactivity
  );

  await prisma.auditLog.create({ data: { userId: user.id, action: "LOGIN_SUCCESS" } });

  return res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}

async function me(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });
  if (!user) return res.status(404).json({ error: "User not found." });
  return res.json(user);
}

module.exports = { register, login, me };
