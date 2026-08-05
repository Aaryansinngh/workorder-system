import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user, logout } = useAuth();

  return (
    <div style={{ maxWidth: 640, margin: "40px auto", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ fontSize: 22 }}>Welcome, {user?.name}</h1>
        <button onClick={logout}>Log out</button>
      </div>
      <p style={{ color: "#555" }}>Role: {user?.role}</p>
      <p style={{ marginTop: 24 }}>
        Auth module is wired up. Work Order / Job Card / Inventory dashboards go here next.
      </p>
    </div>
  );
}
