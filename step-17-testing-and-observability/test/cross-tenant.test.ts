/**
 * Cross-tenant database isolation integration test.
 *
 * Creates a temporary test table and a low-privilege role (no BYPASSRLS),
 * applies the production RLS pattern, then proves:
 * - same-company reads succeed
 * - cross-company reads return empty (RLS blocks them)
 * - empty tenant context returns no rows
 *
 * The test role mirrors the connector role used by the deployed Worker.
 * Run with: npm run test:integration
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import postgres from "postgres";

function loadDevVars(): Record<string, string> {
  try {
    const content = readFileSync(join(process.cwd(), ".dev.vars"), "utf8");
    return Object.fromEntries(
      content.split("\n")
        .filter(l => l.includes("=") && !l.startsWith("#"))
        .map(l => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
    );
  } catch { return {}; }
}

const vars = loadDevVars();
const NEON_URL = vars.NEON_URL ?? process.env.NEON_URL ?? "";
if (!NEON_URL) throw new Error("NEON_URL not found in .dev.vars");

// Owner connection for setup
const owner = postgres(NEON_URL, { max: 3, fetch_types: false, idle_timeout: 10 });

// Low-privilege connection (set up in beforeAll below)
let connector: postgres.Sql;

const ORG_A = "ct-test-org-a";
const ORG_B = "ct-test-org-b";
const TEST_TABLE = "ct_rls_test_rows";
const TEST_ROLE  = "ct_test_connector";

// Extract DB name from NEON_URL for GRANT
function dbNameFromUrl(url: string): string {
  try { return new URL(url).pathname.replace("/", ""); } catch { return "neondb"; }
}

beforeAll(async () => {
  const dbName = dbNameFromUrl(NEON_URL);

  // 1. Drop from previous run
  await owner.unsafe(`DROP TABLE IF EXISTS ${TEST_TABLE}`);

  // 2. Create test table with production RLS pattern
  await owner.unsafe(`
    CREATE TABLE ${TEST_TABLE} (
      id     SERIAL PRIMARY KEY,
      org_id TEXT NOT NULL,
      value  TEXT NOT NULL
    );
    ALTER TABLE ${TEST_TABLE} ENABLE ROW LEVEL SECURITY;
    ALTER TABLE ${TEST_TABLE} FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON ${TEST_TABLE}
      USING  (org_id = current_setting('app.tenant_id', true))
      WITH CHECK (org_id = current_setting('app.tenant_id', true));
  `);

  // 3. Create low-privilege test role (no BYPASSRLS)
  await owner.unsafe(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${TEST_ROLE}') THEN
        CREATE ROLE ${TEST_ROLE} NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT LOGIN NOBYPASSRLS PASSWORD 'ct_test_pw_1234';
      END IF;
    END $$;
  `);

  // 4. Grant minimum access — connect + usage + SELECT/INSERT on test table
  await owner.unsafe(`
    GRANT CONNECT ON DATABASE "${dbName}" TO ${TEST_ROLE};
    GRANT USAGE ON SCHEMA public TO ${TEST_ROLE};
    GRANT SELECT, INSERT ON TABLE ${TEST_TABLE} TO ${TEST_ROLE};
    GRANT USAGE, SELECT ON SEQUENCE ${TEST_TABLE}_id_seq TO ${TEST_ROLE};
  `);

  // 5. Build connector URL by swapping credentials
  const connectorUrl = NEON_URL.replace(/\/\/[^:]+:[^@]+@/, `//${TEST_ROLE}:ct_test_pw_1234@`);
  connector = postgres(connectorUrl, { max: 3, fetch_types: false, idle_timeout: 10 });

  // 6. Seed rows via owner (bypasses RLS intentionally for setup)
  await owner`INSERT INTO ${owner(TEST_TABLE)} (org_id, value) VALUES (${ORG_A}, 'secret-a'), (${ORG_B}, 'secret-b')`;
}, 30000);

afterAll(async () => {
  await owner.unsafe(`DROP TABLE IF EXISTS ${TEST_TABLE}`).catch(() => {});
  await owner.unsafe(`DROP ROLE IF EXISTS ${TEST_ROLE}`).catch(() => {});
  await connector?.end({ timeout: 5 }).catch(() => {});
  await owner.end({ timeout: 5 });
});

describe("Cross-tenant database isolation (RLS)", () => {
  it("Company A can read its own row via connector role", async () => {
    const rows = await connector.begin(async tx => {
      await tx`SELECT set_config('app.tenant_id', ${ORG_A}, true)`;
      return tx.unsafe(`SELECT org_id, value FROM ${TEST_TABLE}`);
    });
    expect(rows.length).toBe(1);
    expect(rows[0].org_id).toBe(ORG_A);
    expect(rows[0].value).toBe("secret-a");
  }, 10000);

  it("Company B cannot read Company A's row (RLS blocks it)", async () => {
    const rows = await connector.begin(async tx => {
      await tx`SELECT set_config('app.tenant_id', ${ORG_B}, true)`;
      return tx.unsafe(`SELECT org_id, value FROM ${TEST_TABLE} WHERE org_id = '${ORG_A}'`);
    });
    expect(rows.length).toBe(0);
  }, 10000);

  it("Company A cannot read Company B's row (RLS blocks it)", async () => {
    const rows = await connector.begin(async tx => {
      await tx`SELECT set_config('app.tenant_id', ${ORG_A}, true)`;
      return tx.unsafe(`SELECT org_id, value FROM ${TEST_TABLE} WHERE org_id = '${ORG_B}'`);
    });
    expect(rows.length).toBe(0);
  }, 10000);

  it("Company B can read its own row via connector role", async () => {
    const rows = await connector.begin(async tx => {
      await tx`SELECT set_config('app.tenant_id', ${ORG_B}, true)`;
      return tx.unsafe(`SELECT org_id, value FROM ${TEST_TABLE}`);
    });
    expect(rows.length).toBe(1);
    expect(rows[0].org_id).toBe(ORG_B);
    expect(rows[0].value).toBe("secret-b");
  }, 10000);

  it("empty tenant context returns no rows (safe default)", async () => {
    const rows = await connector.begin(async tx => {
      await tx`SELECT set_config('app.tenant_id', '', true)`;
      return tx.unsafe(`SELECT org_id FROM ${TEST_TABLE}`);
    });
    expect(rows.length).toBe(0);
  }, 10000);
});
