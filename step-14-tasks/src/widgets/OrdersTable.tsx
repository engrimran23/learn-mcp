import { createRoot } from "react-dom/client";

interface Order {
  id: number;
  order_date: string;
  customer: string;
  city: string;
  item_count: number;
  total: number;
}

interface Props {
  orders: Order[];
  next_cursor: number | null;
  has_more: boolean;
}

function OrdersTable({ orders, next_cursor, has_more }: Props) {
  return (
    <div>
      <h3 style={{ marginBottom: 10, fontSize: 15 }}>Orders ({orders.length})</h3>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: "2px solid #ddd", textAlign: "left" }}>
            <th style={{ padding: "6px 8px" }}>ID</th>
            <th style={{ padding: "6px 8px" }}>Date</th>
            <th style={{ padding: "6px 8px" }}>Customer</th>
            <th style={{ padding: "6px 8px" }}>City</th>
            <th style={{ padding: "6px 8px" }}>Items</th>
            <th style={{ padding: "6px 8px", textAlign: "right" }}>Total</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} style={{ borderBottom: "1px solid #eee" }}>
              <td style={{ padding: "6px 8px", color: "#888" }}>#{o.id}</td>
              <td style={{ padding: "6px 8px" }}>{o.order_date}</td>
              <td style={{ padding: "6px 8px", fontWeight: 500 }}>{o.customer}</td>
              <td style={{ padding: "6px 8px" }}>{o.city}</td>
              <td style={{ padding: "6px 8px" }}>{o.item_count}</td>
              <td style={{ padding: "6px 8px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                {Number(o.total).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {has_more && (
        <p style={{ marginTop: 8, color: "#888", fontSize: 12 }}>
          More orders available — cursor: {next_cursor}
        </p>
      )}
    </div>
  );
}

const data: Props = (window as any).__MCP_DATA__ ?? { orders: [], next_cursor: null, has_more: false };

createRoot(document.getElementById("root")!).render(<OrdersTable {...data} />);
