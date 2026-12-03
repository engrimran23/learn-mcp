// Inventory KPI dashboard — 4 metrics: total SKUs, low-stock items, total value, open POs
// Intent: "how is our stock?", "inventory overview", "dashboard"
export const inventoryDashboardHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:14px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}.card{background:#2a2a2a!important;border-color:#444!important}}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.card{background:#f8f9fa;border:1px solid #e5e7eb;border-radius:8px;padding:14px}
.label{font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px}
.value{font-size:22px;font-weight:700;color:#1f2937;line-height:1.2}
.value.warn{color:#dc2626}
.sub{font-size:11px;color:#9ca3af;margin-top:3px}
h3{margin-bottom:12px;font-size:15px;color:#374151}
</style>
</head>
<body><div id="root"></div>
<script>
var d=window.__MCP_DATA__||{};
document.getElementById("root").innerHTML=
  '<h3>Inventory Dashboard</h3><div class="grid">'+
  '<div class="card"><div class="label">Total SKUs</div><div class="value">'+Number(d.total_skus||0)+'</div><div class="sub">products tracked</div></div>'+
  '<div class="card"><div class="label">Low Stock</div><div class="value'+(Number(d.low_stock_count||0)>0?' warn':'')+'">'+Number(d.low_stock_count||0)+'</div><div class="sub">below reorder level</div></div>'+
  '<div class="card"><div class="label">Stock Value</div><div class="value" style="font-size:17px">'+Number(d.total_value||0).toLocaleString()+'</div><div class="sub">'+(d.currency||'PKR')+'</div></div>'+
  '<div class="card"><div class="label">Open POs</div><div class="value">'+Number(d.open_pos||0)+'</div><div class="sub">purchase orders</div></div>'+
  '</div>';
</script>
</body></html>`;

// Stock level table — shows all products with current stock vs reorder level
// Intent: "show stock levels", "what's running low?", "list inventory"
export const stockTableHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:14px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}}
table{width:100%;border-collapse:collapse}
th{padding:6px 8px;text-align:left;border-bottom:2px solid #ddd;font-size:12px;color:#555}
td{padding:6px 8px;border-bottom:1px solid #eee}
.low{background:#fef2f2}
h3{margin-bottom:10px;font-size:15px}
.badge{display:inline-block;padding:2px 6px;border-radius:4px;font-size:11px}
.badge-low{background:#fee2e2;color:#dc2626}
.badge-ok{background:#dcfce7;color:#16a34a}
</style>
</head>
<body><div id="root"></div>
<script>
var d=window.__MCP_DATA__||{products:[]};
var rows=(d.products||[]).map(function(p){
  var low=Number(p.current_stock)<=Number(p.reorder_level);
  return '<tr class="'+(low?'low':'')+'">'+
    '<td><strong>'+p.name+'</strong><br><span style="color:#888;font-size:11px">'+p.sku+'</span></td>'+
    '<td>'+Number(p.current_stock)+' '+p.unit+'</td>'+
    '<td>'+Number(p.reorder_level)+'</td>'+
    '<td><span class="badge '+(low?'badge-low':'badge-ok')+'">'+( low?'⚠ Low':'✓ OK')+'</span></td>'+
    '<td style="color:#888">'+(p.supplier_name||'—')+'</td>'+
    '</tr>';
}).join('');
document.getElementById("root").innerHTML=
  '<h3>Stock Levels ('+(d.products||[]).length+' products)</h3>'+
  '<table><thead><tr><th>Product</th><th>In Stock</th><th>Reorder At</th><th>Status</th><th>Supplier</th></tr></thead>'+
  '<tbody>'+rows+'</tbody></table>';
</script>
</body></html>`;

// Purchase order card — shows one PO with its items
// Intent: "show PO #5", "view purchase order"
export const poCardHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:14px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
h3{font-size:15px}
.badge{padding:3px 8px;border-radius:12px;font-size:11px;font-weight:600}
.draft{background:#fef9c3;color:#854d0e}.sent{background:#dbeafe;color:#1e40af}
.received{background:#dcfce7;color:#166534}.cancelled{background:#fee2e2;color:#991b1b}
table{width:100%;border-collapse:collapse;margin-top:10px}
th{padding:5px 8px;text-align:left;border-bottom:2px solid #ddd;font-size:12px;color:#555}
td{padding:5px 8px;border-bottom:1px solid #eee}
.meta{color:#6b7280;font-size:12px;margin-bottom:8px}
</style>
</head>
<body><div id="root"></div>
<script>
var d=window.__MCP_DATA__||{};
var status=d.status||'draft';
var items=(d.items||[]).map(function(i){
  return '<tr><td>'+i.product_name+'</td><td>'+i.qty_ordered+'</td><td>'+Number(i.unit_cost).toLocaleString()+'</td><td>'+(i.qty_received||0)+'</td></tr>';
}).join('');
var total=(d.items||[]).reduce(function(s,i){return s+Number(i.qty_ordered)*Number(i.unit_cost);},0);
document.getElementById("root").innerHTML=
  '<div class="header"><h3>PO #'+d.id+'</h3><span class="badge '+status+'">'+status+'</span></div>'+
  '<div class="meta">Supplier: <strong>'+(d.supplier_name||'—')+'</strong> &nbsp;|&nbsp; Created: '+String(d.created_at||'').slice(0,10)+
  (d.expected_delivery?' &nbsp;|&nbsp; Expected: '+d.expected_delivery:'')+
  (d.notes?' &nbsp;|&nbsp; '+d.notes:'')+'</div>'+
  '<table><thead><tr><th>Product</th><th>Qty</th><th>Unit Cost</th><th>Received</th></tr></thead>'+
  '<tbody>'+items+'</tbody></table>'+
  '<div style="text-align:right;margin-top:8px;font-weight:700">Total: '+total.toLocaleString()+'</div>';
</script>
</body></html>`;
