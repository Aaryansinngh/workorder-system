require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const authRoutes = require("./routes/auth");
const workOrderRoutes = require("./routes/workOrders");
const equipmentRoutes = require("./routes/equipment");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: process.env.CLIENT_ORIGIN || "*" },
});

// Make io available to controllers later (e.g. WorkOrder/JobCard status pushes,
// REQ-WO-5 / REQ-JC-6) via req.app.get("io").
app.set("io", io);

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "*" }));
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api/work-orders", workOrderRoutes);
app.use("/api/equipment", equipmentRoutes);
// Next modules mount here as they're built:
// app.use("/api/job-cards", jobCardRoutes);
// app.use("/api/material-requests", materialRequestRoutes);
// app.use("/api/inventory", inventoryRoutes);
// app.use("/api/dashboard", dashboardRoutes);

io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);
  socket.on("disconnect", () => console.log("Client disconnected:", socket.id));
});

// Generic error handler — keeps error messages non-technical for the client (REQ-AUTH-7 pattern)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`Backend listening on port ${PORT}`));
