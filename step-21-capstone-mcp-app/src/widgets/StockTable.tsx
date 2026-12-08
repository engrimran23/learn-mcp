import React from "react";
import { createRoot } from "react-dom/client";

interface Product {
  id: number;
  name: string;
  sku: string;
  unit: string;
  unit_cost: number;
  reorder_level: number;
  current_stock: number;
  stock_value: number;
  supplier_name: string;
}

function StockTable() {
  const data: { products: Product[] } = (window as any).__MCP_DATA__ ?? { products: [] };
  const products = data.products ?? [];

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr style={{ background: "#f7f8fa", borderBottom: "2px solid #e2e8f0" }}>
            {["SKU", "Name", "Stock", "Reorder", "Status", "Supplier"].map(h => (
              <th key={h} style={{ padding: "8px 10px", textAlign: "left", fontWeight: 600, color: "#4a5568" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {products.length === 0 && (
            <tr><td colSpan={6} style={{ padding: 16, textAlign: "center", color: "#718096" }}>No products found.</td></tr>
          )}
          {products.map((p, i) => {
            const isLow = p.current_stock <= p.reorder_level;
            return (
              <tr key={p.id} style={{ background: i % 2 === 0 ? "#fff" : "#f7f8fa", borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: "7px 10px", fontFamily: "monospace", color: "#4a5568" }}>{p.sku}</td>
                <td style={{ padding: "7px 10px", fontWeight: 500 }}>{p.name}</td>
                <td style={{ padding: "7px 10px", fontWeight: 700, color: isLow ? "#e53e3e" : "#2d3748" }}>{p.current_stock}</td>
                <td style={{ padding: "7px 10px", color: "#718096" }}>{p.reorder_level}</td>
                <td style={{ padding: "7px 10px" }}>
                  <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: isLow ? "#fff5f5" : "#f0fff4", color: isLow ? "#e53e3e" : "#38a169" }}>
                    {isLow ? "Low" : "OK"}
                  </span>
                </td>
                <td style={{ padding: "7px 10px", color: "#718096", fontSize: 12 }}>{p.supplier_name}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StockTable />);
