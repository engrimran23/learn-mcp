import { createRoot } from "react-dom/client";
import { useState } from "react";

function OrderForm() {
  const [email, setEmail] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("1");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !productId) return;
    setLoading(true);
    setStatus(null);
    // Post message to host to call create_order tool
    window.parent.postMessage({
      type: "mcp-tool-call",
      tool: "create_order",
      args: {
        customer_email: email,
        order_date: date,
        items: [{ product_id: Number(productId), quantity: Number(qty) }],
      },
    }, "*");

    // Listen for response
    const handler = (ev: MessageEvent) => {
      if (ev.data?.type === "mcp-tool-result") {
        window.removeEventListener("message", handler);
        setLoading(false);
        setStatus(ev.data.result ?? "Order created!");
      }
    };
    window.addEventListener("message", handler);
    setTimeout(() => { window.removeEventListener("message", handler); setLoading(false); setStatus("Order submitted — check your orders list."); }, 5000);
  };

  const input: React.CSSProperties = { width: "100%", padding: "6px 8px", border: "1px solid #ccc", borderRadius: 4, fontSize: 14, marginBottom: 10 };
  const btn: React.CSSProperties = { padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 14 };

  return (
    <div>
      <h3 style={{ marginBottom: 12, fontSize: 15 }}>Create Order</h3>
      <form onSubmit={submit}>
        <label style={{ fontSize: 12, color: "#555" }}>Customer email</label>
        <input style={input} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="ali@karachifoods.com" required />
        <label style={{ fontSize: 12, color: "#555" }}>Order date</label>
        <input style={input} type="date" value={date} onChange={e => setDate(e.target.value)} required />
        <label style={{ fontSize: 12, color: "#555" }}>Product ID</label>
        <input style={input} type="number" value={productId} onChange={e => setProductId(e.target.value)} placeholder="1" min="1" required />
        <label style={{ fontSize: 12, color: "#555" }}>Quantity</label>
        <input style={input} type="number" value={qty} onChange={e => setQty(e.target.value)} min="1" required />
        <button style={btn} type="submit" disabled={loading}>{loading ? "Submitting…" : "Create Order"}</button>
      </form>
      {status && <p style={{ marginTop: 10, color: "#16a34a", fontSize: 13 }}>{status}</p>}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<OrderForm />);
