export function importPage(baseUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Import Products — Stockroom</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;background:#f9fafb;color:#111;min-height:100vh}
nav{background:#fff;border-bottom:1px solid #e5e7eb;padding:12px 24px;display:flex;justify-content:space-between;align-items:center}
.logo{font-size:18px;font-weight:800;color:#2563eb}
.nav-right a{font-size:13px;color:#6b7280;margin-left:16px}
.container{max-width:860px;margin:40px auto;padding:0 16px}
h1{font-size:24px;font-weight:800;margin-bottom:4px}
.sub{color:#6b7280;font-size:14px;margin-bottom:32px}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:24px;margin-bottom:20px}
.card h2{font-size:16px;font-weight:700;margin-bottom:16px;display:flex;align-items:center;gap:8px}
.step-num{background:#2563eb;color:#fff;width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0}

/* Upload zone */
.drop-zone{border:2px dashed #d1d5db;border-radius:8px;padding:48px;text-align:center;cursor:pointer;transition:all 0.2s}
.drop-zone:hover,.drop-zone.drag-over{border-color:#2563eb;background:#eff6ff}
.drop-zone input{display:none}
.drop-icon{font-size:40px;margin-bottom:12px}
.drop-text{font-size:15px;font-weight:600;color:#374151;margin-bottom:4px}
.drop-sub{font-size:13px;color:#9ca3af}
.file-selected{background:#f0fdf4;border-color:#16a34a;padding:16px}
.file-name{font-size:14px;font-weight:600;color:#15803d}

/* Mapping table */
.mapping-table{width:100%;border-collapse:collapse}
.mapping-table th{background:#f9fafb;padding:10px 12px;text-align:left;font-size:12px;color:#6b7280;font-weight:600;border-bottom:1px solid #e5e7eb}
.mapping-table td{padding:10px 12px;font-size:13px;border-bottom:1px solid #f3f4f6;vertical-align:middle}
.mapping-table select{width:100%;border:1px solid #d1d5db;border-radius:6px;padding:6px 8px;font-size:13px;background:#fff}
.badge-required{background:#fef2f2;color:#dc2626;font-size:11px;padding:2px 6px;border-radius:4px;font-weight:600}
.badge-optional{background:#f9fafb;color:#9ca3af;font-size:11px;padding:2px 6px;border-radius:4px}
.badge-mapped{background:#f0fdf4;color:#16a34a;font-size:11px;padding:2px 6px;border-radius:4px;font-weight:600}
.badge-missing{background:#fef3c7;color:#d97706;font-size:11px;padding:2px 6px;border-radius:4px}

/* Preview */
.preview-table{width:100%;border-collapse:collapse;font-size:12px}
.preview-table th{background:#f9fafb;padding:8px 10px;text-align:left;font-weight:600;border-bottom:1px solid #e5e7eb;color:#6b7280}
.preview-table td{padding:8px 10px;border-bottom:1px solid #f3f4f6}
.preview-table tr:last-child td{border-bottom:none}

/* Buttons */
.btn{display:inline-block;padding:10px 20px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;border:none}
.btn-primary{background:#16a34a;color:#fff}
.btn-primary:hover{background:#15803d}
.btn-primary:disabled{background:#9ca3af;cursor:not-allowed}
.btn-outline{background:#fff;border:1px solid #d1d5db;color:#374151}
.btn-outline:hover{background:#f9fafb}
.btn-row{display:flex;gap:12px;margin-top:16px}

/* Progress */
.progress-bar{height:8px;background:#e5e7eb;border-radius:4px;overflow:hidden;margin:12px 0}
.progress-fill{height:100%;background:#16a34a;border-radius:4px;transition:width 0.3s}
.log{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px;font-size:12px;font-family:monospace;max-height:200px;overflow-y:auto;margin-top:12px}
.log-line{margin-bottom:4px}
.log-ok{color:#16a34a}
.log-err{color:#dc2626}
.log-info{color:#6b7280}

/* Alert */
.alert{padding:12px 16px;border-radius:8px;font-size:13px;margin-bottom:16px}
.alert-info{background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8}
.alert-success{background:#f0fdf4;border:1px solid #bbf7d0;color:#15803d}
.alert-error{background:#fef2f2;border:1px solid #fecaca;color:#dc2626}

.hidden{display:none}
</style>
</head>
<body>
<nav>
  <div class="logo">📦 Stockroom</div>
  <div class="nav-right">
    <a href="${baseUrl}/">Home</a>
    <a href="${baseUrl}/auth/signup">Sign Up</a>
  </div>
</nav>

<div class="container">
  <h1>Import Products</h1>
  <p class="sub">Upload your product list in any format. We'll detect your columns automatically.</p>

  <!-- LOGIN REQUIRED NOTICE -->
  <div id="loginNotice" class="alert alert-info hidden">
    ⚠️ You must be logged in to import products.
    <a href="${baseUrl}/auth/authorize" style="font-weight:700">Log in here →</a>
  </div>

  <!-- STEP 1: UPLOAD -->
  <div class="card" id="step1">
    <h2><span class="step-num">1</span> Choose Your File</h2>
    <div class="alert alert-info">
      Supported formats: <strong>CSV, Excel (.xlsx), Word (.docx)</strong><br>
      Any column names work — we'll match them automatically.<br>
      Required columns: <strong>Product Name</strong> and <strong>SKU/Code</strong>
    </div>
    <div class="drop-zone" id="dropZone">
      <input type="file" id="fileInput" accept=".csv,.xlsx,.xls,.docx">
      <div class="drop-icon">📂</div>
      <div class="drop-text">Drop your file here or click to browse</div>
      <div class="drop-sub">CSV · Excel · Word</div>
    </div>
    <div class="btn-row">
      <button class="btn btn-primary" id="analyzeBtn" disabled onclick="analyzeFile()">Detect Columns →</button>
    </div>
  </div>

  <!-- STEP 2: COLUMN MAPPING -->
  <div class="card hidden" id="step2">
    <h2><span class="step-num">2</span> Confirm Column Mapping</h2>
    <p style="font-size:13px;color:#6b7280;margin-bottom:16px">
      We detected these columns in your file. Adjust any that look wrong.
    </p>
    <table class="mapping-table" id="mappingTable">
      <thead><tr><th>Stockroom Field</th><th>Your Column</th><th>Status</th></tr></thead>
      <tbody id="mappingBody"></tbody>
    </table>

    <h3 style="font-size:14px;font-weight:700;margin-top:20px;margin-bottom:8px">Preview (first 3 rows)</h3>
    <div style="overflow-x:auto">
      <table class="preview-table" id="previewTable"></table>
    </div>

    <div class="btn-row">
      <button class="btn btn-outline" onclick="resetForm()">← Back</button>
      <button class="btn btn-primary" id="importBtn" onclick="startImport()">Import Products →</button>
    </div>
  </div>

  <!-- STEP 3: PROGRESS -->
  <div class="card hidden" id="step3">
    <h2><span class="step-num">3</span> Importing...</h2>
    <div class="progress-bar"><div class="progress-fill" id="progressFill" style="width:0%"></div></div>
    <p id="progressText" style="font-size:13px;color:#6b7280">Starting import...</p>
    <div class="log" id="importLog"></div>
  </div>

  <!-- STEP 4: DONE -->
  <div class="card hidden" id="step4">
    <h2>✅ Import Complete!</h2>
    <div id="resultSummary" style="font-size:14px;margin-bottom:16px"></div>
    <div class="btn-row">
      <button class="btn btn-outline" onclick="resetForm()">Import Another File</button>
    </div>
  </div>
</div>

<script>
const BASE = "${baseUrl}";
let selectedFile = null;
let detectedData = null; // {headers, mapping, preview, rows}
let authToken = null;

// Get token from localStorage (set by login page) or URL param
authToken = localStorage.getItem("stockroom_token") || new URLSearchParams(location.search).get("token");

// Drop zone
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const analyzeBtn = document.getElementById("analyzeBtn");

dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("dragover", e => { e.preventDefault(); dropZone.classList.add("drag-over"); });
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
dropZone.addEventListener("drop", e => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  if (e.dataTransfer.files[0]) selectFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener("change", () => { if (fileInput.files[0]) selectFile(fileInput.files[0]); });

function selectFile(file) {
  selectedFile = file;
  dropZone.classList.add("file-selected");
  dropZone.innerHTML = \`
    <div class="drop-icon">📄</div>
    <div class="file-name">\${file.name}</div>
    <div class="drop-sub">\${(file.size / 1024).toFixed(1)} KB · Click to change</div>
  \`;
  dropZone.onclick = () => fileInput.click();
  analyzeBtn.disabled = false;
}

async function analyzeFile() {
  if (!selectedFile) return;
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = "Detecting columns...";

  const form = new FormData();
  form.append("file", selectedFile);

  try {
    const headers = authToken ? { "Authorization": "Bearer " + authToken } : {};
    const res = await fetch(BASE + "/api/products/detect-columns", { method: "POST", headers, body: form });
    if (res.status === 401) { showLoginNotice(); return; }
    const data = await res.json();
    if (data.error) { alert("Error: " + data.error); analyzeBtn.disabled = false; analyzeBtn.textContent = "Detect Columns →"; return; }
    detectedData = data;
    showMappingStep(data);
  } catch(e) {
    alert("Failed to analyze file: " + e.message);
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = "Detect Columns →";
  }
}

function showLoginNotice() {
  document.getElementById("loginNotice").classList.remove("hidden");
  analyzeBtn.disabled = false;
  analyzeBtn.textContent = "Detect Columns →";
}

function showMappingStep(data) {
  document.getElementById("step1").classList.add("hidden");
  document.getElementById("step2").classList.remove("hidden");

  const fields = [
    { key: "name",          label: "Product Name",    required: true },
    { key: "sku",           label: "SKU / Code",      required: true },
    { key: "unit_cost",     label: "Unit Cost/Price",  required: false },
    { key: "unit",          label: "Unit",             required: false },
    { key: "reorder_level", label: "Reorder Level",    required: false },
    { key: "supplier_name", label: "Supplier Name",    required: false },
    { key: "category",      label: "Category",         required: false },
    { key: "image_url",     label: "Image URL",        required: false },
  ];

  const tbody = document.getElementById("mappingBody");
  tbody.innerHTML = "";

  for (const field of fields) {
    const mapped = data.mapping[field.key];
    const options = ["(ignore)", ...data.headers].map(h =>
      \`<option value="\${h}" \${h === (mapped || "(ignore)") ? "selected" : ""}>\${h}</option>\`
    ).join("");

    const badge = mapped
      ? \`<span class="badge-mapped">✓ Detected</span>\`
      : field.required
        ? \`<span class="badge-missing">⚠ Not found</span>\`
        : \`<span class="badge-optional">Optional</span>\`;

    tbody.innerHTML += \`
      <tr>
        <td>
          \${field.label}
          \${field.required ? '<span class="badge-required">required</span>' : ''}
        </td>
        <td><select id="map_\${field.key}">\${options}</select></td>
        <td>\${badge}</td>
      </tr>
    \`;
  }

  // Preview table
  const pt = document.getElementById("previewTable");
  const previewRows = data.preview || [];
  if (previewRows.length > 0) {
    const headers = data.headers;
    pt.innerHTML = \`
      <thead><tr>\${headers.map(h => \`<th>\${h}</th>\`).join("")}</tr></thead>
      <tbody>\${previewRows.map(row =>
        \`<tr>\${headers.map(h => \`<td>\${row[h] ?? ""}</td>\`).join("")}</tr>\`
      ).join("")}</tbody>
    \`;
  }
}

async function startImport() {
  document.getElementById("step2").classList.add("hidden");
  document.getElementById("step3").classList.remove("hidden");

  // Build mapping from selects
  const fields = ["name","sku","unit_cost","unit","reorder_level","supplier_name","category","image_url"];
  const mapping = {};
  for (const f of fields) {
    const val = document.getElementById("map_" + f)?.value;
    mapping[f] = val === "(ignore)" ? null : val || null;
  }

  if (!mapping.name || !mapping.sku) {
    alert("Product Name and SKU columns are required.");
    document.getElementById("step2").classList.remove("hidden");
    document.getElementById("step3").classList.add("hidden");
    return;
  }

  const rows = detectedData.rows;
  const BATCH = 100;
  let totalInserted = 0, totalUpdated = 0, totalErrors = 0;
  const log = document.getElementById("importLog");

  function addLog(msg, type="info") {
    const div = document.createElement("div");
    div.className = "log-line log-" + type;
    div.textContent = msg;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  addLog(\`Total: \${rows.length} products to import\`, "info");

  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH).map(row => {
      const p = {};
      for (const [field, col] of Object.entries(mapping)) {
        if (col) p[field] = row[col] ?? "";
      }
      return p;
    }).filter(p => p.name && p.sku);

    const pct = Math.round((i / rows.length) * 100);
    document.getElementById("progressFill").style.width = pct + "%";
    document.getElementById("progressText").textContent =
      \`Importing \${i+1}–\${Math.min(i+BATCH, rows.length)} of \${rows.length}...\`;

    try {
      const headers = { "Content-Type": "application/json" };
      if (authToken) headers["Authorization"] = "Bearer " + authToken;
      const res = await fetch(BASE + "/api/products/import", { method: "POST", headers, body: JSON.stringify(batch) });
      const data = await res.json();
      if (data.error) { addLog("❌ " + data.error, "err"); totalErrors += batch.length; }
      else {
        addLog(\`✅ Rows \${i+1}-\${i+batch.length}: \${data.inserted} new, \${data.updated} updated\`, "ok");
        totalInserted += data.inserted; totalUpdated += data.updated;
        if (data.errors?.length) data.errors.forEach(e => addLog("⚠ " + e, "err"));
        totalErrors += data.errors?.length ?? 0;
      }
    } catch(e) { addLog("❌ Network error: " + e.message, "err"); totalErrors += batch.length; }
  }

  document.getElementById("progressFill").style.width = "100%";
  document.getElementById("progressText").textContent = "Done!";

  // Show results
  document.getElementById("step3").classList.add("hidden");
  document.getElementById("step4").classList.remove("hidden");
  document.getElementById("resultSummary").innerHTML = \`
    <div style="display:flex;gap:24px;flex-wrap:wrap">
      <div style="text-align:center;padding:16px;background:#f0fdf4;border-radius:8px;min-width:100px">
        <div style="font-size:32px;font-weight:800;color:#16a34a">\${totalInserted}</div>
        <div style="font-size:13px;color:#6b7280">New products added</div>
      </div>
      <div style="text-align:center;padding:16px;background:#eff6ff;border-radius:8px;min-width:100px">
        <div style="font-size:32px;font-weight:800;color:#2563eb">\${totalUpdated}</div>
        <div style="font-size:13px;color:#6b7280">Products updated</div>
      </div>
      \${totalErrors ? \`<div style="text-align:center;padding:16px;background:#fef2f2;border-radius:8px;min-width:100px">
        <div style="font-size:32px;font-weight:800;color:#dc2626">\${totalErrors}</div>
        <div style="font-size:13px;color:#6b7280">Errors</div>
      </div>\` : ""}
    </div>
    <p style="margin-top:16px;font-size:13px;color:#6b7280">
      You can now ask Claude about your products: <em>"Show me our stock levels"</em>
    </p>
  \`;
}

function resetForm() {
  selectedFile = null;
  detectedData = null;
  document.getElementById("step1").classList.remove("hidden");
  document.getElementById("step2").classList.add("hidden");
  document.getElementById("step3").classList.add("hidden");
  document.getElementById("step4").classList.add("hidden");
  document.getElementById("loginNotice").classList.add("hidden");
  dropZone.classList.remove("file-selected");
  dropZone.innerHTML = \`
    <input type="file" id="fileInput" accept=".csv,.xlsx,.xls,.docx">
    <div class="drop-icon">📂</div>
    <div class="drop-text">Drop your file here or click to browse</div>
    <div class="drop-sub">CSV · Excel · Word</div>
  \`;
  dropZone.onclick = () => document.getElementById("fileInput").click();
  document.getElementById("fileInput").addEventListener("change", () => {
    const f = document.getElementById("fileInput").files[0];
    if (f) selectFile(f);
  });
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = "Detect Columns →";
  document.getElementById("importLog").innerHTML = "";
}
</script>
</body>
</html>`;
}
