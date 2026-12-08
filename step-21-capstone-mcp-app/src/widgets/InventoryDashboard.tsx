import React from "react";
import { createRoot } from "react-dom/client";

interface DashboardData {
  total_skus: number;
  low_stock_count: number;
  total_value: number;
  open_pos: number;
  currency: string;
}

function InventoryDashboard() {
  const data: DashboardData = (window as any).__MCP_DATA__ ?? { total_skus: 0, low_stock_count: 0, total_value: 0, open_pos: 0, currency: "PKR" };

  const cards = [
    { label: "Total SKUs", value: data.total_skus, color: "#0070f3" },
    { label: "Low Stock", value: data.low_stock_count, color: data.low_stock_count > 0 ? "#e53e3e" : "#38a169" },
    { label: "Stock Value", value: `${data.currency} ${Number(data.total_value).toLocaleString()}`, color: "#0070f3" },
    { label: "Open POs", value: data.open_pos, color: "#805ad5" },
  ];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12, padding: 4 }}>
      {cards.map(c => (
        <div key={c.label} style={{ background: "#f7f8fa", border: "1px solid #e2e8f0", borderRadius: 8, padding: "12px 16px" }}>
          <div style={{ fontSize: 12, color: "#718096", marginBottom: 4 }}>{c.label}</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: c.color }}>{c.value}</div>
        </div>
      ))}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<InventoryDashboard />);
