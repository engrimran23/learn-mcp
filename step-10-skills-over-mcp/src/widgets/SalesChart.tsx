import { createRoot } from "react-dom/client";

interface Row {
  period?: string;
  product?: string;
  customer?: string;
  revenue: number;
  orders?: number;
  units_sold?: number;
}

interface Props {
  group_by: "month" | "product" | "customer";
  rows: Row[];
}

function SalesChart({ group_by, rows }: Props) {
  const max = Math.max(...rows.map((r) => Number(r.revenue)));
  const label = (r: Row) => r.period ?? r.product ?? r.customer ?? "";

  return (
    <div>
      <h3 style={{ marginBottom: 10, fontSize: 15 }}>
        Sales by {group_by} ({rows.length} entries)
      </h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {rows.map((r, i) => {
          const pct = max > 0 ? (Number(r.revenue) / max) * 100 : 0;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 110, fontSize: 12, flexShrink: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {label(r)}
              </span>
              <div style={{ flex: 1, background: "#f0f0f0", borderRadius: 4, height: 18 }}>
                <div
                  style={{
                    width: `${pct}%`,
                    height: "100%",
                    background: "#2563eb",
                    borderRadius: 4,
                    minWidth: 2,
                  }}
                />
              </div>
              <span style={{ width: 80, textAlign: "right", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
                {Number(r.revenue).toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const data: Props = (window as any).__MCP_DATA__ ?? { group_by: "month", rows: [] };

createRoot(document.getElementById("root")!).render(<SalesChart {...data} />);
