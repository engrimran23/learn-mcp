import { neon } from "@neondatabase/serverless";

const url = process.env.NEON_URL;
if (!url) { console.error("NEON_URL not set"); process.exit(1); }
const sql = neon(url);

// Suppliers: vendors the company buys from
await sql`CREATE TABLE IF NOT EXISTS inv_suppliers (
  id SERIAL PRIMARY KEY, org_id TEXT NOT NULL, name TEXT NOT NULL,
  email TEXT, phone TEXT, terms TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

// Products: items the company stocks
await sql`CREATE TABLE IF NOT EXISTS inv_products (
  id SERIAL PRIMARY KEY, org_id TEXT NOT NULL, name TEXT NOT NULL,
  sku TEXT NOT NULL, unit TEXT NOT NULL DEFAULT 'unit',
  unit_cost NUMERIC(10,2) NOT NULL DEFAULT 0, reorder_level INTEGER NOT NULL DEFAULT 10,
  supplier_id INTEGER REFERENCES inv_suppliers(id), UNIQUE(org_id, sku)
)`;

// Stock movements: every quantity change (positive=in, negative=out)
await sql`CREATE TABLE IF NOT EXISTS inv_stock_movements (
  id SERIAL PRIMARY KEY, org_id TEXT NOT NULL, product_id INTEGER NOT NULL REFERENCES inv_products(id),
  quantity INTEGER NOT NULL, movement_type TEXT NOT NULL, reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

// Purchase orders
await sql`CREATE TABLE IF NOT EXISTS inv_purchase_orders (
  id SERIAL PRIMARY KEY, org_id TEXT NOT NULL, supplier_id INTEGER NOT NULL REFERENCES inv_suppliers(id),
  status TEXT NOT NULL DEFAULT 'draft', notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), expected_delivery DATE
)`;

// PO line items
await sql`CREATE TABLE IF NOT EXISTS inv_po_items (
  id SERIAL PRIMARY KEY, po_id INTEGER NOT NULL REFERENCES inv_purchase_orders(id),
  product_id INTEGER NOT NULL REFERENCES inv_products(id),
  qty_ordered INTEGER NOT NULL, unit_cost NUMERIC(10,2) NOT NULL, qty_received INTEGER NOT NULL DEFAULT 0
)`;

// Price list import jobs (Extra: Queues)
await sql`CREATE TABLE IF NOT EXISTS inv_price_imports (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  total_rows INTEGER NOT NULL DEFAULT 0, done_rows INTEGER NOT NULL DEFAULT 0,
  failed_rows INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), finished_at TIMESTAMPTZ
)`;
await sql`CREATE TABLE IF NOT EXISTS inv_price_import_errors (
  id SERIAL PRIMARY KEY, import_id TEXT NOT NULL REFERENCES inv_price_imports(id),
  row_number INTEGER NOT NULL, reason TEXT NOT NULL
)`;

// Billing table
await sql`CREATE TABLE IF NOT EXISTS company_plans (
  org_id TEXT PRIMARY KEY, plan_name TEXT NOT NULL DEFAULT 'free',
  stripe_customer_id TEXT, stripe_subscription_id TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

// RLS on org_id tables
for (const table of ["inv_suppliers","inv_products","inv_stock_movements","inv_purchase_orders","inv_price_imports","company_plans"]) {
  await sql.unsafe(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
  await sql.unsafe(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
  await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON ${table}`);
  await sql.unsafe(`CREATE POLICY tenant_isolation ON ${table} USING (org_id = current_setting('app.tenant_id', true)) WITH CHECK (org_id = current_setting('app.tenant_id', true))`);
}

// RLS on join tables (no org_id — filter via parent)
for (const [table, cond] of [
  ["inv_po_items", "po_id IN (SELECT id FROM inv_purchase_orders WHERE org_id = current_setting('app.tenant_id', true))"],
  ["inv_price_import_errors", "import_id IN (SELECT id FROM inv_price_imports WHERE org_id = current_setting('app.tenant_id', true))"],
]) {
  await sql.unsafe(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
  await sql.unsafe(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
  await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON ${table}`);
  await sql.unsafe(`CREATE POLICY tenant_isolation ON ${table} USING (${cond})`);
}

// Stock level view
await sql`CREATE OR REPLACE VIEW inv_stock_levels AS
  SELECT p.id, p.org_id, p.name, p.sku, p.unit, p.unit_cost::numeric AS unit_cost, p.reorder_level,
         COALESCE(SUM(m.quantity), 0)::int AS current_stock,
         (p.unit_cost * COALESCE(SUM(m.quantity), 0))::numeric AS stock_value,
         s.name AS supplier_name, p.supplier_id
  FROM inv_products p
  LEFT JOIN inv_stock_movements m ON m.product_id = p.id AND m.org_id = p.org_id
  LEFT JOIN inv_suppliers s ON s.id = p.supplier_id AND s.org_id = p.org_id
  GROUP BY p.id, p.org_id, p.name, p.sku, p.unit, p.unit_cost, p.reorder_level, s.name, p.supplier_id`;

console.log("Stockroom Inventory migrations applied.");
