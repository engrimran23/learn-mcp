import React from "react";
import { createRoot } from "react-dom/client";

interface PoItem {
  product_name: string;
  qty_ordered: number;
  unit_cost: number;
  qty_received: number;
}

interface PoData {
  id: number;
  supplier_name: string;
  status: string;
  created_at: string;
  expected_delivery: string;
  notes: string;
  items: PoItem[];
}

const STATUS_COLOR: Record<string, string> = {
  draft: "#805ad5",
  sent: "#0070f3",
  received: "#38a169",
  cancelled: "#e53e3e",
};

function PoCard() {
  const po: PoData = (window as any).__MCP_DATA__ ?? { id: 0, supplier_name: "", status: "draft", created_at: "", expected_delivery: "", notes: "", items: [] };
  const total = (po.items ?? []).reduce((s, i) => s + i.qty_ordered * Number(i.unit_cost), 0);
  const color = STATUS_COLOR[po.status] ?? "#718096";

  return (
    <div style={{ border: "1px solid #e2e8f0", borderRadius: 10, overflow: "hidden", fontSize: 13 }}>
      <div style={{ background: "#f7f8fa", padding: "10px 16px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <span style={{ fontWeight: 700, fontSize: 15 }}>PO #{po.id}</span>
          <span style={{ marginLeft: 8, color: "#718096" }}>{po.supplier_name}</span>
        </div>
        <span style={{ padding: "3px 10px", borderRadius: 12, fontSize: 11, fontWeight: 700, background: color + "22", color }}>{po.status.toUpperCase()}</span>
      </div>
      <div style={{ padding: "8px 16px", display: "flex", gap: 20, color: "#718096", borderBottom: "1px solid #e2e8f0", fontSize: 12 }}>
        {po.created_at && <span>Created: {po.created_at.slice(0, 10)}</span>}
        {po.expected_delivery && <span>Expected: {po.expected_delivery.slice(0, 10)}</span>}
        {po.notes && <span>Note: {po.notes}</span>}
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#f7f8fa" }}>
            {["Product", "Qty Ordered", "Unit Cost", "Received"].map(h => (
              <th key={h} style={{ padding: "7px 12px", textAlign: "left", fontWeight: 600, color: "#4a5568", fontSize: 12 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(po.items ?? []).map((item, i) => (
            <tr key={i} style={{ borderTop: "1px solid #e2e8f0" }}>
              <td style={{ padding: "7px 12px" }}>{item.product_name}</td>
              <td style={{ padding: "7px 12px" }}>{item.qty_ordered}</td>
              <td style={{ padding: "7px 12px" }}>PKR {Number(item.unit_cost).toLocaleString()}</td>
              <td style={{ padding: "7px 12px", color: item.qty_received >= item.qty_ordered ? "#38a169" : "#718096" }}>{item.qty_received ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ padding: "10px 16px", textAlign: "right", fontWeight: 700, borderTop: "1px solid #e2e8f0", background: "#f7f8fa" }}>
        Total: PKR {total.toLocaleString()}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<PoCard />);
