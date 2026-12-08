// D1 database helpers — users, tenants and tokens

export interface User {
  id: string;
  email: string;
  password_hash: string;
  tenant_id: string;
  role: "member" | "admin" | "removed";
}

export interface Tenant {
  id: string;
  name: string;
  tier: "shared" | "enterprise";
}

export interface Token {
  id: string;
  user_id: string;
  tenant_id: string;
  expires_at: number;
}

export async function migrate(db: D1Database) {
  await db.exec(`CREATE TABLE IF NOT EXISTS tenants (id TEXT PRIMARY KEY, name TEXT NOT NULL, tier TEXT NOT NULL DEFAULT 'shared')`);
  await db.exec(`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, tenant_id TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member')`);
  await db.exec(`CREATE TABLE IF NOT EXISTS tokens (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, tenant_id TEXT NOT NULL, expires_at INTEGER NOT NULL)`);
  await db.exec(`CREATE TABLE IF NOT EXISTS auth_codes (code TEXT PRIMARY KEY, user_id TEXT NOT NULL, tenant_id TEXT NOT NULL, expires_at INTEGER NOT NULL, redirect_uri TEXT NOT NULL DEFAULT '', code_challenge TEXT, code_challenge_method TEXT)`);
  await db.exec(`CREATE TABLE IF NOT EXISTS clients (id TEXT PRIMARY KEY, secret TEXT NOT NULL, redirect_uris TEXT NOT NULL, name TEXT NOT NULL)`);
  // Safe migrations for existing deployments
  try { await db.exec(`ALTER TABLE tenants ADD COLUMN tier TEXT NOT NULL DEFAULT 'shared'`); } catch { /* already exists */ }
  try { await db.exec(`ALTER TABLE auth_codes ADD COLUMN redirect_uri TEXT NOT NULL DEFAULT ''`); } catch { /* already exists */ }
  try { await db.exec(`ALTER TABLE auth_codes ADD COLUMN code_challenge TEXT`); } catch { /* already exists */ }
  try { await db.exec(`ALTER TABLE auth_codes ADD COLUMN code_challenge_method TEXT`); } catch { /* already exists */ }
}

export async function getUserByEmail(db: D1Database, email: string): Promise<User | null> {
  const row = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first<User>();
  return row ?? null;
}

export async function getUserById(db: D1Database, id: string): Promise<User | null> {
  const row = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<User>();
  return row ?? null;
}

export async function getTenantById(db: D1Database, id: string): Promise<Tenant | null> {
  const row = await db.prepare("SELECT * FROM tenants WHERE id = ?").bind(id).first<Tenant>();
  return row ?? null;
}

export async function getTenantMembers(db: D1Database, tenantId: string): Promise<User[]> {
  const rows = await db.prepare("SELECT * FROM users WHERE tenant_id = ? AND role != 'removed'").bind(tenantId).all<User>();
  return rows.results ?? [];
}

export async function createTenant(db: D1Database, id: string, name: string): Promise<void> {
  await db.prepare("INSERT INTO tenants (id, name, tier) VALUES (?, ?, 'shared')").bind(id, name).run();
}

export async function createUser(db: D1Database, user: User): Promise<void> {
  await db.prepare(
    "INSERT INTO users (id, email, password_hash, tenant_id, role) VALUES (?, ?, ?, ?, ?)"
  ).bind(user.id, user.email, user.password_hash, user.tenant_id, user.role).run();
}

export async function removeMember(db: D1Database, userId: string, tenantId: string): Promise<boolean> {
  const user = await db.prepare("SELECT id FROM users WHERE id = ? AND tenant_id = ? AND role != 'removed'").bind(userId, tenantId).first();
  if (!user) return false;
  await db.prepare("UPDATE users SET role = 'removed' WHERE id = ? AND tenant_id = ?").bind(userId, tenantId).run();
  return true;
}

export async function inviteMember(db: D1Database, userId: string, email: string, passwordHash: string, tenantId: string): Promise<void> {
  await db.prepare(
    "INSERT INTO users (id, email, password_hash, tenant_id, role) VALUES (?, ?, ?, ?, 'member')"
  ).bind(userId, email, passwordHash, tenantId).run();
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

export async function createClient(db: D1Database, id: string, secret: string, redirectUris: string[], name: string): Promise<void> {
  await db.prepare("INSERT OR REPLACE INTO clients (id, secret, redirect_uris, name) VALUES (?, ?, ?, ?)")
    .bind(id, secret, JSON.stringify(redirectUris), name).run();
}

export async function getClient(db: D1Database, id: string): Promise<{ id: string; secret: string; redirect_uris: string[]; name: string } | null> {
  const row = await db.prepare("SELECT * FROM clients WHERE id = ?").bind(id).first<{ id: string; secret: string; redirect_uris: string; name: string }>();
  if (!row) return null;
  return { ...row, redirect_uris: JSON.parse(row.redirect_uris) as string[] };
}

export async function createAuthCode(db: D1Database, code: string, userId: string, tenantId: string, redirectUri: string, codeChallenge?: string): Promise<void> {
  const expiresAt = Date.now() + 5 * 60 * 1000;
  await db.prepare(
    "INSERT INTO auth_codes (code, user_id, tenant_id, expires_at, redirect_uri, code_challenge, code_challenge_method) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(code, userId, tenantId, expiresAt, redirectUri, codeChallenge ?? null, codeChallenge ? "S256" : null).run();
}

export async function consumeAuthCode(db: D1Database, code: string): Promise<{ userId: string; tenantId: string; redirectUri: string; codeChallenge: string | null } | null> {
  const row = await db.prepare("SELECT * FROM auth_codes WHERE code = ?").bind(code).first<{ user_id: string; tenant_id: string; expires_at: number; redirect_uri: string; code_challenge: string | null }>();
  if (!row || row.expires_at < Date.now()) return null;
  await db.prepare("DELETE FROM auth_codes WHERE code = ?").bind(code).run();
  return { userId: row.user_id, tenantId: row.tenant_id, redirectUri: row.redirect_uri, codeChallenge: row.code_challenge };
}
