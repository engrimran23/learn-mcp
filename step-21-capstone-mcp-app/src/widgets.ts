export const inventoryDashboardHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:14px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}.card{background:#2a2a2a!important;border-color:#333!important}}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;padding:4px}
.card{background:#f7f8fa;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px}
.label{font-size:12px;color:#718096;margin-bottom:4px}
.value{font-size:22px;font-weight:700}
</style>
</head>
<body>
<div class="grid" id="root"></div>
<script>
var d = window.__MCP_DATA__ || {total_skus:0,low_stock_count:0,total_value:0,open_pos:0,currency:"PKR"};
var cards = [
  {label:"Total SKUs",   value:d.total_skus, color:"#0070f3"},
  {label:"Low Stock",    value:d.low_stock_count, color:d.low_stock_count>0?"#e53e3e":"#38a169"},
  {label:"Stock Value",  value:(d.currency||"PKR")+" "+Number(d.total_value).toLocaleString(), color:"#0070f3"},
  {label:"Open POs",     value:d.open_pos, color:"#805ad5"}
];
var root = document.getElementById("root");
cards.forEach(function(c){
  var div = document.createElement("div");
  div.className = "card";
  div.innerHTML = '<div class="label">'+c.label+'</div><div class="value" style="color:'+c.color+'">'+c.value+'</div>';
  root.appendChild(div);
});
</script>
</body>
</html>`;

export const stockTableHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:13px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}thead tr{background:#2a2a2a!important}tr:nth-child(even){background:#222!important}}
table{width:100%;border-collapse:collapse}
thead tr{background:#f7f8fa;border-bottom:2px solid #e2e8f0}
th{padding:8px 10px;text-align:left;font-weight:600;color:#4a5568}
td{padding:7px 10px;border-bottom:1px solid #e2e8f0}
tr:nth-child(even) td{background:#f7f8fa}
.badge{display:inline-block;padding:2px 8px;border-radius:12px;font-size:11px;font-weight:600}
.low{background:#fff5f5;color:#e53e3e}
.ok{background:#f0fff4;color:#38a169}
.mono{font-family:monospace;color:#4a5568}
.muted{color:#718096}
</style>
</head>
<body>
<div style="overflow-x:auto">
<table id="tbl">
<thead><tr><th>SKU</th><th>Name</th><th>Stock</th><th>Reorder</th><th>Status</th><th>Supplier</th></tr></thead>
<tbody id="body"></tbody>
</table>
</div>
<script>
var products = (window.__MCP_DATA__ || {products:[]}).products || [];
var tbody = document.getElementById("body");
if(products.length === 0){
  tbody.innerHTML = '<tr><td colspan="6" style="padding:16px;text-align:center;color:#718096">No products found.</td></tr>';
} else {
  products.forEach(function(p){
    var low = p.current_stock <= p.reorder_level;
    var tr = document.createElement("tr");
    tr.innerHTML =
      '<td class="mono">'+p.sku+'</td>'+
      '<td style="font-weight:500">'+p.name+'</td>'+
      '<td style="font-weight:700;color:'+(low?"#e53e3e":"#2d3748")+'">'+p.current_stock+'</td>'+
      '<td class="muted">'+p.reorder_level+'</td>'+
      '<td><span class="badge '+(low?"low":"ok")+'">'+(low?"Low":"OK")+'</span></td>'+
      '<td class="muted" style="font-size:12px">'+(p.supplier_name||"")+'</td>';
    tbody.appendChild(tr);
  });
}
</script>
</body>
</html>`;

export const poCardHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:13px;color:#111;background:#fff}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}.header,.foot,.meta{background:#2a2a2a!important}thead tr{background:#2a2a2a!important}}
.header{background:#f7f8fa;padding:10px 16px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center}
.po-id{font-weight:700;font-size:15px}
.supplier{margin-left:8px;color:#718096}
.badge{padding:3px 10px;border-radius:12px;font-size:11px;font-weight:700}
.meta{padding:8px 16px;display:flex;gap:20px;color:#718096;border-bottom:1px solid #e2e8f0;font-size:12px}
table{width:100%;border-collapse:collapse}
thead tr{background:#f7f8fa}
th{padding:7px 12px;text-align:left;font-weight:600;color:#4a5568;font-size:12px}
td{padding:7px 12px;border-top:1px solid #e2e8f0}
.foot{padding:10px 16px;text-align:right;font-weight:700;border-top:1px solid #e2e8f0;background:#f7f8fa}
</style>
</head>
<body>
<div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">
  <div class="header">
    <div><span class="po-id" id="po-id"></span><span class="supplier" id="supplier"></span></div>
    <span class="badge" id="status-badge"></span>
  </div>
  <div class="meta" id="meta"></div>
  <table>
    <thead><tr><th>Product</th><th>Qty Ordered</th><th>Unit Cost</th><th>Received</th></tr></thead>
    <tbody id="items"></tbody>
  </table>
  <div class="foot" id="total"></div>
</div>
<script>
var colors = {draft:"#805ad5",sent:"#0070f3",received:"#38a169",cancelled:"#e53e3e"};
var d = window.__MCP_DATA__ || {id:0,supplier_name:"",status:"draft",created_at:"",expected_delivery:"",notes:"",items:[]};
var items = d.items || [];
var color = colors[d.status] || "#718096";

document.getElementById("po-id").textContent = "PO #" + d.id;
document.getElementById("supplier").textContent = d.supplier_name || "";

var badge = document.getElementById("status-badge");
badge.textContent = (d.status||"").toUpperCase();
badge.style.background = color + "22";
badge.style.color = color;

var metaParts = [];
if(d.created_at) metaParts.push("Created: " + d.created_at.slice(0,10));
if(d.expected_delivery) metaParts.push("Expected: " + d.expected_delivery.slice(0,10));
if(d.notes) metaParts.push("Note: " + d.notes);
document.getElementById("meta").textContent = metaParts.join("  ·  ");

var tbody = document.getElementById("items");
var total = 0;
items.forEach(function(item){
  var cost = Number(item.unit_cost);
  total += item.qty_ordered * cost;
  var tr = document.createElement("tr");
  var received = item.qty_received || 0;
  tr.innerHTML =
    '<td>'+item.product_name+'</td>'+
    '<td>'+item.qty_ordered+'</td>'+
    '<td>PKR '+cost.toLocaleString()+'</td>'+
    '<td style="color:'+(received>=item.qty_ordered?"#38a169":"#718096")+'">'+received+'</td>';
  tbody.appendChild(tr);
});

document.getElementById("total").textContent = "Total: PKR " + total.toLocaleString();
</script>
</body>
</html>`;
