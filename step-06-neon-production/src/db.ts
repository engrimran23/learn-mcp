// D1 database helpers — users, tenants and tokens

export interface User {
  id: string;
  email: string;
  password_hash: string;
  tenant_id: string;
  role: "member" | "admin";
}

export interface Tenant {
  id: string;
  name: string;
}

export interface Token {
  id: string;
  user_id: string;
  tenant_id: string;
  expires_at: number;
}

export async function migrate(db: D1Database) {
  await db.exec(`CREATE TABLE IF NOT EXISTS tenants (id TEXT PRIMARY KEY, name TEXT NOT NULL)`);
  await db.exec(`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, tenant_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member')`);
  await db.exec(`CREATE TABLE IF NOT EXISTS tokens (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, tenant_id TEXT NOT NULL, expires_at INTEGER NOT NULL)`);
  await db.exec(`CREATE TABLE IF NOT EXISTS auth_codes (code TEXT PRIMARY KEY, user_id TEXT NOT NULL, tenant_id TEXT NOT NULL, expires_at INTEGER NOT NULL)`);
}

export async function getUserByEmail(db: D1Database, email: string): Promise<User | null> {
  const row = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first<User>();
  return row ?? null;
}

export async function createTenant(db: D1Database, id: string, name: string): Promise<void> {
  await db.prepare("INSERT INTO tenants (id, name) VALUES (?, ?)").bind(id, name).run();
}

export async function createUser(db: D1Database, user: User): Promise<void> {
  await db.prepare(
    "INSERT INTO users (id, email, password_hash, tenant_id, role) VALUES (?, ?, ?, ?, ?)"
  ).bind(user.id, user.email, user.password_hash, user.tenant_id, user.role).run();
}

export async function createToken(db: D1Database, token: Token): Promise<void> {
  await db.prepare(
    "INSERT INTO tokens (id, user_id, tenant_id, expires_at) VALUES (?, ?, ?, ?)"
  ).bind(token.id, token.user_id, token.tenant_id, token.expires_at).run();
}

export async function getToken(db: D1Database, id: string): Promise<Token | null> {
  const row = await db.prepare("SELECT * FROM tokens WHERE id = ?").bind(id).first<Token>();
  return row ?? null;
}

export async function getUserById(db: D1Database, id: string): Promise<User | null> {
  const row = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<User>();
  return row ?? null;
}

export async function getTenantMembers(db: D1Database, tenantId: string): Promise<User[]> {
  const rows = await db.prepare("SELECT * FROM users WHERE tenant_id = ?").bind(tenantId).all<User>();
  return rows.results ?? [];
}

export async function createAuthCode(db: D1Database, code: string, userId: string, tenantId: string): Promise<void> {
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
  await db.prepare(
    "INSERT INTO auth_codes (code, user_id, tenant_id, expires_at) VALUES (?, ?, ?, ?)"
  ).bind(code, userId, tenantId, expiresAt).run();
}

export async function consumeAuthCode(db: D1Database, code: string): Promise<{ userId: string; tenantId: string } | null> {
  const row = await db.prepare("SELECT * FROM auth_codes WHERE code = ?").bind(code).first<{ user_id: string; tenant_id: string; expires_at: number }>();
  if (!row || row.expires_at < Date.now()) return null;
  await db.prepare("DELETE FROM auth_codes WHERE code = ?").bind(code).run();
  return { userId: row.user_id, tenantId: row.tenant_id };
}
