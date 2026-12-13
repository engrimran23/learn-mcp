/**
 * Stockroom Bulk Product Import Script
 * =====================================
 * Supports: CSV, Excel (.xlsx), Word (.docx)
 * Images:   Put image files in an "images/" folder next to your product file.
 *           Name them exactly like the SKU, e.g. HND-BP-150.jpg
 *
 * Usage:
 *   node scripts/import-products.mjs <file> [options]
 *
 * Examples:
 *   node scripts/import-products.mjs products.csv
 *   node scripts/import-products.mjs products.xlsx --images ./images
 *   node scripts/import-products.mjs products.docx --email me@example.com --password MyPass123
 *
 * Required columns (any order, case-insensitive):
 *   name, sku, unit_cost
 *
 * Optional columns:
 *   unit, reorder_level, supplier_name, category, image_url
 *
 * Environment variables (or pass as flags):
 *   STOCKROOM_EMAIL     your login email
 *   STOCKROOM_PASSWORD  your login password
 *   STOCKROOM_URL       server base URL (default: https://learn-mcp-step-21.stockroom-imran.workers.dev)
 */

import { readFileSync, existsSync, readdirSync } from "fs";
import { extname, basename, join, dirname } from "path";
import { fileURLToPath } from "url";
import { parse } from "csv-parse/sync";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── Parse CLI args ────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
if (args.length === 0 || args[0] === "--help") {
  console.log(`
Stockroom Bulk Product Import
Usage: node scripts/import-products.mjs <file> [options]

Options:
  --email <email>       Login email
  --password <pass>     Login password
  --images <folder>     Folder containing product images (named by SKU)
  --url <url>           Server URL (default: https://learn-mcp-step-21.stockroom-imran.workers.dev)
  --dry-run             Parse file and show products without importing

Supported file formats:
  .csv   Comma or semicolon separated
  .xlsx  Excel spreadsheet
  .docx  Word document with a table

Image matching:
  Put images in a folder (e.g. ./images/)
  Name them by SKU: HND-BP-150.jpg, HND-BP-150.png, etc.
  Pass --images ./images to the script
`);
  process.exit(0);
}

const filePath = args[0];
let email    = process.env.STOCKROOM_EMAIL    ?? "";
let password = process.env.STOCKROOM_PASSWORD ?? "";
let baseUrl  = process.env.STOCKROOM_URL      ?? "https://learn-mcp-step-21.stockroom-imran.workers.dev";
let imagesDir = null;
let dryRun   = false;

for (let i = 1; i < args.length; i++) {
  if (args[i] === "--email"    && args[i+1]) { email    = args[++i]; }
  if (args[i] === "--password" && args[i+1]) { password = args[++i]; }
  if (args[i] === "--url"      && args[i+1]) { baseUrl  = args[++i]; }
  if (args[i] === "--images"   && args[i+1]) { imagesDir = args[++i]; }
  if (args[i] === "--dry-run") { dryRun = true; }
}

if (!existsSync(filePath)) {
  console.error(`Error: File not found: ${filePath}`);
  process.exit(1);
}

// ── File parsers ──────────────────────────────────────────────────────────────

function normalizeKey(key) {
  return key.toLowerCase().trim().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
}

function normalizeRow(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[normalizeKey(k)] = typeof v === "string" ? v.trim() : v;
  }
  // Aliases
  if (!out.unit_cost  && out.price)         out.unit_cost = out.price;
  if (!out.unit_cost  && out.cost)          out.unit_cost = out.cost;
  if (!out.unit_cost  && out.unit_price)    out.unit_cost = out.unit_price;
  if (!out.reorder_level && out.reorder)    out.reorder_level = out.reorder;
  if (!out.reorder_level && out.min_stock)  out.reorder_level = out.min_stock;
  if (!out.supplier_name && out.supplier)   out.supplier_name = out.supplier;
  if (!out.supplier_name && out.vendor)     out.supplier_name = out.vendor;
  if (!out.sku && out.code)                 out.sku = out.code;
  if (!out.sku && out.part_number)          out.sku = out.part_number;
  if (!out.sku && out.part_no)              out.sku = out.part_no;
  return out;
}

async function parseFile(filePath) {
  const ext = extname(filePath).toLowerCase();

  if (ext === ".csv") {
    const content = readFileSync(filePath, "utf8");
    const rows = parse(content, { columns: true, skip_empty_lines: true, trim: true, relax_column_count: true });
    return rows.map(normalizeRow);
  }

  if (ext === ".xlsx" || ext === ".xls") {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(readFileSync(filePath));
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
    return rows.map(normalizeRow);
  }

  if (ext === ".docx") {
    const mammoth = await import("mammoth");
    // Extract raw text and find tables
    const result = await mammoth.extractRawText({ path: filePath });
    const lines = result.value.split("\n").filter(l => l.trim());

    // Find header line (contains common column names)
    const headerIdx = lines.findIndex(l =>
      /name|sku|price|cost|unit/i.test(l)
    );
    if (headerIdx === -1) throw new Error("Could not find a table header row in the Word document. Make sure your document has a table with column names like: name, sku, unit_cost");

    const headers = lines[headerIdx].split(/\t|\s{2,}/).map(h => h.trim()).filter(Boolean);
    const rows = [];
    for (let i = headerIdx + 1; i < lines.length; i++) {
      const vals = lines[i].split(/\t|\s{2,}/).map(v => v.trim());
      if (vals.length < 2) continue;
      const row = {};
      headers.forEach((h, idx) => { row[h] = vals[idx] ?? ""; });
      rows.push(normalizeRow(row));
    }
    return rows;
  }

  throw new Error(`Unsupported file format: ${ext}. Use .csv, .xlsx, or .docx`);
}

// ── Image loader ──────────────────────────────────────────────────────────────

function loadImages(imagesDir) {
  if (!imagesDir || !existsSync(imagesDir)) return {};
  const imageMap = {};
  const files = readdirSync(imagesDir);
  for (const file of files) {
    const ext = extname(file).toLowerCase();
    if (![".jpg", ".jpeg", ".png", ".gif", ".webp"].includes(ext)) continue;
    const sku = basename(file, ext).toUpperCase();
    const data = readFileSync(join(imagesDir, file));
    const mimeType = ext === ".png" ? "image/png" : ext === ".gif" ? "image/gif" : ext === ".webp" ? "image/webp" : "image/jpeg";
    imageMap[sku] = `data:${mimeType};base64,${data.toString("base64")}`;
  }
  return imageMap;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

async function getToken(email, password) {
  const reg = await fetch(`${baseUrl}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_name: "import-script", redirect_uris: ["http://localhost:9999/cb"] }),
  }).then(r => r.json());

  const verifier  = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const hashBuf   = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(hashBuf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=/g,"");

  const authUrl = `${baseUrl}/auth/authorize?client_id=${reg.client_id}&redirect_uri=http://localhost:9999/cb&response_type=code&code_challenge=${challenge}&code_challenge_method=S256`;
  const authRes = await fetch(authUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ email, password }),
    redirect: "manual",
  });

  const loc  = authRes.headers.get("location") ?? "";
  const code = new URL(loc).searchParams.get("code");
  if (!code) throw new Error(`Login failed. Check your email and password.\nServer response: ${loc}`);

  const tokenRes = await fetch(`${baseUrl}/auth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: reg.client_id, client_secret: reg.client_secret, redirect_uri: "http://localhost:9999/cb", code_verifier: verifier }),
  }).then(r => r.json());

  if (!tokenRes.access_token) throw new Error(`Token error: ${JSON.stringify(tokenRes)}`);
  return tokenRes.access_token;
}

// ── Validate products ─────────────────────────────────────────────────────────

function validateProducts(rows) {
  const valid = [];
  const skipped = [];
  for (const row of rows) {
    if (!row.name) { skipped.push(`Row skipped: missing "name"`); continue; }
    if (!row.sku)  { skipped.push(`"${row.name}" skipped: missing "sku"`); continue; }
    const cost = parseFloat(row.unit_cost ?? 0);
    if (isNaN(cost)) { skipped.push(`"${row.name}" skipped: invalid unit_cost "${row.unit_cost}"`); continue; }
    valid.push({
      name:          row.name,
      sku:           String(row.sku).toUpperCase(),
      unit:          row.unit || "unit",
      unit_cost:     cost,
      reorder_level: parseInt(row.reorder_level ?? 5),
      supplier_name: row.supplier_name || "",
      category:      row.category || "",
      image_url:     row.image_url || null,
    });
  }
  return { valid, skipped };
}

// ── Main ──────────────────────────────────────────────────────────────────────

console.log(`\n📦 Stockroom Product Import`);
console.log(`File: ${filePath}`);

// Parse file
console.log(`\nParsing file...`);
let rows;
try {
  rows = await parseFile(filePath);
} catch (err) {
  console.error(`\n❌ Failed to parse file: ${err.message}`);
  process.exit(1);
}
console.log(`Found ${rows.length} rows`);

// Load images
const imageMap = loadImages(imagesDir);
if (Object.keys(imageMap).length > 0) {
  console.log(`Found ${Object.keys(imageMap).length} images in ${imagesDir}`);
}

// Validate
const { valid, skipped } = validateProducts(rows);

// Attach images
for (const p of valid) {
  if (!p.image_url && imageMap[p.sku]) {
    p.image_url = imageMap[p.sku];
    console.log(`  🖼  Image matched: ${p.sku}`);
  }
}

// Show preview
console.log(`\n✅ Valid products: ${valid.length}`);
if (skipped.length > 0) {
  console.log(`⚠️  Skipped: ${skipped.length}`);
  skipped.forEach(s => console.log(`   - ${s}`));
}

if (valid.length === 0) {
  console.error("\n❌ No valid products to import.");
  process.exit(1);
}

// Show preview table
console.log(`\nPreview (first 5):`);
console.table(valid.slice(0, 5).map(p => ({
  SKU:      p.sku,
  Name:     p.name.slice(0, 30),
  Unit:     p.unit,
  Cost:     `PKR ${p.unit_cost}`,
  Reorder:  p.reorder_level,
  Supplier: p.supplier_name || "—",
  Image:    p.image_url ? "✅" : "—",
})));

if (dryRun) {
  console.log("\n🔍 Dry run — no data was imported.");
  process.exit(0);
}

// Get credentials
if (!email) {
  const { createInterface } = await import("readline");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  email = await new Promise(r => rl.question("Email: ", r));
  password = await new Promise(r => rl.question("Password: ", ans => { rl.close(); r(ans); }));
}

// Authenticate
console.log(`\nLogging in as ${email}...`);
let token;
try {
  token = await getToken(email, password);
  console.log("✅ Authenticated");
} catch (err) {
  console.error(`\n❌ ${err.message}`);
  process.exit(1);
}

// Import in batches of 100
const BATCH = 100;
let totalInserted = 0;
let totalUpdated  = 0;
let totalErrors   = 0;

for (let i = 0; i < valid.length; i += BATCH) {
  const batch = valid.slice(i, i + BATCH);
  const from  = i + 1;
  const to    = Math.min(i + BATCH, valid.length);
  process.stdout.write(`Importing ${from}–${to} of ${valid.length}...`);

  const rawRes = await fetch(`${baseUrl}/api/products/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
    body: JSON.stringify(batch),
  });
  const text = await rawRes.text();
  let res;
  try { res = JSON.parse(text); } catch { console.log(`\n❌ Server error (${rawRes.status}):\n${text.slice(0, 500)}`); process.exit(1); }

  if (res.error) {
    console.log(` ❌ ${res.error}`);
    totalErrors += batch.length;
  } else {
    console.log(` ✅ ${res.inserted} new, ${res.updated} updated, ${res.errors?.length ?? 0} errors`);
    totalInserted += res.inserted;
    totalUpdated  += res.updated;
    totalErrors   += res.errors?.length ?? 0;
    if (res.errors?.length) res.errors.forEach(e => console.log(`   ⚠️  ${e}`));
  }
}

console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`✅ Import complete!`);
console.log(`   ${totalInserted} new products added`);
console.log(`   ${totalUpdated}  products updated`);
if (totalErrors > 0) console.log(`   ⚠️  ${totalErrors} errors`);
console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
