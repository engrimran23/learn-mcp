import { neon } from "@neondatabase/serverless";

export async function runMigrations(neonUrl: string) {
  const sql = neon(neonUrl);

  // Migration 001: create normalized sales schema
  await sql`
    CREATE TABLE IF NOT EXISTS customers (
      id SERIAL PRIMARY KEY,
      org_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      city TEXT NOT NULL,
      UNIQUE(org_id, email)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      org_id TEXT NOT NULL,
      name TEXT NOT NULL,
      UNIQUE(org_id, name)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      org_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      unit_price NUMERIC(10,2) NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      org_id TEXT NOT NULL,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      order_date DATE NOT NULL
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      unit_price_at_sale NUMERIC(10,2) NOT NULL
    )
  `;
}

export async function seedSampleData(neonUrl: string, orgId: string) {
  const sql = neon(neonUrl);

  // Check if data already exists
  const existing = await sql`SELECT COUNT(*) as count FROM customers WHERE org_id = ${orgId}`;
  if (Number(existing[0].count) > 0) return;

  // Seed categories
  await sql`INSERT INTO categories (org_id, name) VALUES (${orgId}, 'Electronics'), (${orgId}, 'Furniture'), (${orgId}, 'Stationery') ON CONFLICT DO NOTHING`;

  const cats = await sql`SELECT id, name FROM categories WHERE org_id = ${orgId}`;
  const electronics = cats.find((c: {id: number, name: string}) => c.name === 'Electronics')!;
  const furniture = cats.find((c: {id: number, name: string}) => c.name === 'Furniture')!;
  const stationery = cats.find((c: {id: number, name: string}) => c.name === 'Stationery')!;

  // Seed products
  await sql`INSERT INTO products (org_id, name, category_id, unit_price) VALUES
    (${orgId}, 'Laptop', ${electronics.id}, 85000),
    (${orgId}, 'Phone', ${electronics.id}, 45000),
    (${orgId}, 'Office Chair', ${furniture.id}, 15000),
    (${orgId}, 'Desk', ${furniture.id}, 25000),
    (${orgId}, 'Notebook Pack', ${stationery.id}, 500)
  `;

  const prods = await sql`SELECT id, name, unit_price FROM products WHERE org_id = ${orgId}`;
  const laptop = prods.find((p: {id: number, name: string, unit_price: number}) => p.name === 'Laptop')!;
  const phone = prods.find((p: {id: number, name: string, unit_price: number}) => p.name === 'Phone')!;
  const chair = prods.find((p: {id: number, name: string, unit_price: number}) => p.name === 'Office Chair')!;
  const notebook = prods.find((p: {id: number, name: string, unit_price: number}) => p.name === 'Notebook Pack')!;

  // Seed customers
  await sql`INSERT INTO customers (org_id, name, email, city) VALUES
    (${orgId}, 'Karachi Foods', 'ali@karachifoods.com', 'Karachi'),
    (${orgId}, 'Lahore Traders', 'sara@lahoretraders.com', 'Lahore'),
    (${orgId}, 'Islamabad Corp', 'ahmed@islamabadcorp.com', 'Islamabad')
  `;

  const custs = await sql`SELECT id, name FROM customers WHERE org_id = ${orgId}`;
  const karachi = custs.find((c: {id: number, name: string}) => c.name === 'Karachi Foods')!;
  const lahore = custs.find((c: {id: number, name: string}) => c.name === 'Lahore Traders')!;
  const islamabad = custs.find((c: {id: number, name: string}) => c.name === 'Islamabad Corp')!;

  // Seed orders
  await sql`INSERT INTO orders (org_id, customer_id, order_date) VALUES
    (${orgId}, ${karachi.id}, '2026-10-01'),
    (${orgId}, ${karachi.id}, '2026-11-15'),
    (${orgId}, ${lahore.id}, '2026-10-20'),
    (${orgId}, ${islamabad.id}, '2026-11-01')
  `;

  const orders = await sql`SELECT id FROM orders WHERE org_id = ${orgId} ORDER BY id`;

  // Seed order items
  await sql`INSERT INTO order_items (order_id, product_id, quantity, unit_price_at_sale) VALUES
    (${orders[0].id}, ${laptop.id}, 2, ${laptop.unit_price}),
    (${orders[0].id}, ${notebook.id}, 10, ${notebook.unit_price}),
    (${orders[1].id}, ${phone.id}, 3, ${phone.unit_price}),
    (${orders[2].id}, ${chair.id}, 5, ${chair.unit_price}),
    (${orders[3].id}, ${laptop.id}, 1, ${laptop.unit_price}),
    (${orders[3].id}, ${phone.id}, 2, ${phone.unit_price})
  `;
}
