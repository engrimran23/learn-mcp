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

// pgvector extension and semantic search tables (step 08)
await sql`CREATE EXTENSION IF NOT EXISTS vector`;

await sql`CREATE TABLE IF NOT EXISTS policy_documents (
  id SERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  doc_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(org_id, doc_name)
)`;

await sql`CREATE TABLE IF NOT EXISTS policy_passages (
  id SERIAL PRIMARY KEY,
  org_id TEXT NOT NULL,
  doc_name TEXT NOT NULL,
  line_number INTEGER NOT NULL,
  passage_text TEXT NOT NULL,
  embedding vector(1024)
)`;

// Add description + embedding to products (step 08)
try { await sql`ALTER TABLE products ADD COLUMN description TEXT`; } catch { /* already exists */ }
try { await sql`ALTER TABLE products ADD COLUMN embedding vector(1024)`; } catch { /* already exists */ }

// RLS on new tables
for (const table of ["policy_documents", "policy_passages"]) {
  await sql.unsafe(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
  await sql.unsafe(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
  await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON ${table}`);
  await sql.unsafe(`CREATE POLICY tenant_isolation ON ${table} USING (org_id = current_setting('app.tenant_id', true)) WITH CHECK (org_id = current_setting('app.tenant_id', true))`);
}

// HNSW index for fast similarity search
await sql`CREATE INDEX IF NOT EXISTS policy_passages_embedding_idx ON policy_passages USING hnsw (embedding vector_cosine_ops)`;

// Per-company skill playbook settings (step 10)
await sql`CREATE TABLE IF NOT EXISTS company_playbook (
  org_id TEXT PRIMARY KEY,
  sales_target NUMERIC(12,2) NOT NULL DEFAULT 500000,
  product_terms TEXT NOT NULL DEFAULT '',
  signoff_steps TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

await sql.unsafe(`ALTER TABLE company_playbook ENABLE ROW LEVEL SECURITY`);
await sql.unsafe(`ALTER TABLE company_playbook FORCE ROW LEVEL SECURITY`);
await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON company_playbook`);
await sql.unsafe(`CREATE POLICY tenant_isolation ON company_playbook USING (org_id = current_setting('app.tenant_id', true)) WITH CHECK (org_id = current_setting('app.tenant_id', true))`);

// Bulk import tracking tables (step 12)
await sql`CREATE TABLE IF NOT EXISTS imports (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  total_rows INTEGER NOT NULL DEFAULT 0,
  done_rows INTEGER NOT NULL DEFAULT 0,
  failed_rows INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
)`;

await sql`CREATE TABLE IF NOT EXISTS import_row_errors (
  id SERIAL PRIMARY KEY,
  import_id TEXT NOT NULL REFERENCES imports(id),
  row_number INTEGER NOT NULL,
  reason TEXT NOT NULL
)`;

await sql.unsafe(`ALTER TABLE imports ENABLE ROW LEVEL SECURITY`);
await sql.unsafe(`ALTER TABLE imports FORCE ROW LEVEL SECURITY`);
await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON imports`);
await sql.unsafe(`CREATE POLICY tenant_isolation ON imports USING (org_id = current_setting('app.tenant_id', true)) WITH CHECK (org_id = current_setting('app.tenant_id', true))`);

// Sales report table (step 13)
await sql`CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  current_step TEXT,
  total_revenue NUMERIC(14,2),
  top_product TEXT,
  top_customer TEXT,
  summary JSONB,
  approved_by TEXT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
)`;

await sql.unsafe(`ALTER TABLE reports ENABLE ROW LEVEL SECURITY`);
await sql.unsafe(`ALTER TABLE reports FORCE ROW LEVEL SECURITY`);
await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON reports`);
await sql.unsafe(`CREATE POLICY tenant_isolation ON reports USING (org_id = current_setting('app.tenant_id', true)) WITH CHECK (org_id = current_setting('app.tenant_id', true))`);

// Events table for list_recent_events fallback and poll delivery (step 15)
await sql`CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;
await sql`CREATE INDEX IF NOT EXISTS events_org_created ON events(org_id, created_at DESC)`;
await sql.unsafe(`ALTER TABLE events ENABLE ROW LEVEL SECURITY`);
await sql.unsafe(`ALTER TABLE events FORCE ROW LEVEL SECURITY`);
await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON events`);
await sql.unsafe(`CREATE POLICY tenant_isolation ON events USING (org_id = current_setting('app.tenant_id', true)) WITH CHECK (org_id = current_setting('app.tenant_id', true))`);

// Billing tables (step 20)
// company_plans: one row per org — tracks current plan and Stripe linkage
await sql`CREATE TABLE IF NOT EXISTS company_plans (
  org_id TEXT PRIMARY KEY,
  plan_name TEXT NOT NULL DEFAULT 'free',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  plan_expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

// stripe_checkout_sessions: maps session_id → org_id so webhooks can't be spoofed
await sql`CREATE TABLE IF NOT EXISTS stripe_checkout_sessions (
  session_id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

// stripe_events: idempotency — record each processed Stripe event ID once
await sql`CREATE TABLE IF NOT EXISTS stripe_events (
  event_id TEXT PRIMARY KEY,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

// RLS on company_plans (org-scoped)
await sql.unsafe(`ALTER TABLE company_plans ENABLE ROW LEVEL SECURITY`);
await sql.unsafe(`ALTER TABLE company_plans FORCE ROW LEVEL SECURITY`);
await sql.unsafe(`DROP POLICY IF EXISTS tenant_isolation ON company_plans`);
await sql.unsafe(`CREATE POLICY tenant_isolation ON company_plans USING (org_id = current_setting('app.tenant_id', true)) WITH CHECK (org_id = current_setting('app.tenant_id', true))`);

console.log("Migrations, pgvector and RLS policies applied.");
