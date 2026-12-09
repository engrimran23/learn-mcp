import { createRoot } from "react-dom/client";

interface KpiData {
  period: string;
  total_revenue: number;
  total_orders: number;
  top_product: string;
  top_customer: string;
  currency: string;
}

function KpiCard() {
  const raw = (window as any).__MCP_DATA__;
  const data: KpiData | null = raw ? JSON.parse(raw) : null;

  const cards = data
    ? [
        { label: "Revenue", value: `${data.currency} ${Number(data.total_revenue).toLocaleString()}` },
        { label: "Orders", value: String(data.total_orders) },
        { label: "Top Product", value: data.top_product },
        { label: "Top Customer", value: data.top_customer },
      ]
    : [];

  return (
    <div style={{ fontFamily: "system-ui,sans-serif", padding: 16 }}>
      <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: "#374151" }}>
        KPI Dashboard {data ? `· ${data.period}` : ""}
      </h2>
      {cards.length === 0 ? (
        <p style={{ color: "#6b7280", fontSize: 13 }}>No data available.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 12 }}>
          {cards.map((c) => (
            <div
              key={c.label}
              style={{
                background: "#f9fafb",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                padding: "12px 16px",
              }}
            >
              <div style={{ fontSize: 11, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                {c.label}
              </div>
              <div style={{ fontSize: 20, fontWeight: 700, color: "#111827", marginTop: 4 }}>{c.value}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<KpiCard />);
