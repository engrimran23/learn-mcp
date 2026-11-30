import { neon } from "@neondatabase/serverless";

const url = process.env.NEON_URL;
if (!url) { console.error("NEON_URL not set"); process.exit(1); }

const sql = neon(url);

// Schema
await sql`CREATE TABLE IF NOT EXISTS customers (id SERIAL PRIMARY KEY, org_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, city TEXT NOT NULL, UNIQUE(org_id, email))`;
await sql`CREATE TABLE IF NOT EXISTS categories (id SERIAL PRIMARY KEY, org_id TEXT NOT NULL, name TEXT NOT NULL, UNIQUE(org_id, name))`;
await sql`CREATE TABLE IF NOT EXISTS products (id SERIAL PRIMARY KEY, org_id TEXT NOT NULL, name TEXT NOT NULL, category_id INTEGER NOT NULL REFERENCES categories(id), unit_price NUMERIC(10,2) NOT NULL)`;
await sql`CREATE TABLE IF NOT EXISTS orders (id SERIAL PRIMARY KEY, org_id TEXT NOT NULL, customer_id INTEGER NOT NULL REFERENCES customers(id), order_date DATE NOT NULL)`;
await sql`CREATE TABLE IF NOT EXISTS order_items (id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL, unit_price_at_sale NUMERIC(10,2) NOT NULL)`;

// Per-company settings (step 07)
await sql`CREATE TABLE IF NOT EXISTS company_settings (
  org_id TEXT PRIMARY KEY,
  currency TEXT NOT NULL DEFAULT 'PKR',
  fiscal_year_start INTEGER NOT NULL DEFAULT 1,
  sales_threshold NUMERIC(12,2) NOT NULL DEFAULT 100000
)`;

// Row-level security on every business table with org_id
for (const table of ["customers", "categories", "products", "orders", "company_settings"]) {
  await sql.unsafe(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
  await sql.unsafe(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
  await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON ${table}`);
  await sql.unsafe(`
    CREATE POLICY tenant_isolation ON ${table}
    USING (org_id = current_setting('app.tenant_id', true))
    WITH CHECK (org_id = current_setting('app.tenant_id', true))
  `);
}

// order_items has no org_id — filter via parent orders table
await sql`ALTER TABLE order_items ENABLE ROW LEVEL SECURITY`;
await sql`ALTER TABLE order_items FORCE ROW LEVEL SECURITY`;
await sql`DROP POLICY IF EXISTS tenant_isolation ON order_items`;
await sql`
  CREATE POLICY tenant_isolation ON order_items
  USING (order_id IN (SELECT id FROM orders WHERE org_id = current_setting('app.tenant_id', true)))
  WITH CHECK (order_id IN (SELECT id FROM orders WHERE org_id = current_setting('app.tenant_id', true)))
`;

console.log("Migrations and RLS policies applied.");
