export const ordersTableHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:14px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}}
</style>
</head>
<body>
<div id="root"></div>
<script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
<script>var React = window.React;
var ReactDOM = window.ReactDOM;
var jsxRuntime = { jsx: React.createElement, jsxs: React.createElement, Fragment: React.Fragment };
"use strict";var __Widget=(()=>{var n=(e=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(e,{get:(r,o)=>(typeof require<"u"?require:r)[o]}):e)(function(e){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+e+'" is not supported')});var p=n("react-dom/client"),t=n("react/jsx-runtime");function l({orders:e,next_cursor:r,has_more:o}){return(0,t.jsxs)("div",{children:[(0,t.jsxs)("h3",{style:{marginBottom:10,fontSize:15},children:["Orders (",e.length,")"]}),(0,t.jsxs)("table",{style:{width:"100%",borderCollapse:"collapse"},children:[(0,t.jsx)("thead",{children:(0,t.jsxs)("tr",{style:{borderBottom:"2px solid #ddd",textAlign:"left"},children:[(0,t.jsx)("th",{style:{padding:"6px 8px"},children:"ID"}),(0,t.jsx)("th",{style:{padding:"6px 8px"},children:"Date"}),(0,t.jsx)("th",{style:{padding:"6px 8px"},children:"Customer"}),(0,t.jsx)("th",{style:{padding:"6px 8px"},children:"City"}),(0,t.jsx)("th",{style:{padding:"6px 8px"},children:"Items"}),(0,t.jsx)("th",{style:{padding:"6px 8px",textAlign:"right"},children:"Total"})]})}),(0,t.jsx)("tbody",{children:e.map(d=>(0,t.jsxs)("tr",{style:{borderBottom:"1px solid #eee"},children:[(0,t.jsxs)("td",{style:{padding:"6px 8px",color:"#888"},children:["#",d.id]}),(0,t.jsx)("td",{style:{padding:"6px 8px"},children:d.order_date}),(0,t.jsx)("td",{style:{padding:"6px 8px",fontWeight:500},children:d.customer}),(0,t.jsx)("td",{style:{padding:"6px 8px"},children:d.city}),(0,t.jsx)("td",{style:{padding:"6px 8px"},children:d.item_count}),(0,t.jsx)("td",{style:{padding:"6px 8px",textAlign:"right",fontVariantNumeric:"tabular-nums"},children:Number(d.total).toLocaleString()})]},d.id))})]}),o&&(0,t.jsxs)("p",{style:{marginTop:8,color:"#888",fontSize:12},children:["More orders available \\u2014 cursor: ",r]})]})}var a=window.__MCP_DATA__??{orders:[],next_cursor:null,has_more:!1};(0,p.createRoot)(document.getElementById("root")).render((0,t.jsx)(l,{...a}));})();
</script>
</body>
</html>`;

export const salesChartHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:14px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}}
</style>
</head>
<body>
<div id="root"></div>
<script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
<script>var React = window.React;
var ReactDOM = window.ReactDOM;
var jsxRuntime = { jsx: React.createElement, jsxs: React.createElement, Fragment: React.Fragment };
"use strict";var __Widget=(()=>{var i=(r=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(r,{get:(n,o)=>(typeof require<"u"?require:n)[o]}):r)(function(r){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+r+'" is not supported')});var s=i("react-dom/client"),e=i("react/jsx-runtime");function u({group_by:r,rows:n}){let o=Math.max(...n.map(t=>Number(t.revenue))),a=t=>t.period??t.product??t.customer??"";return(0,e.jsxs)("div",{children:[(0,e.jsxs)("h3",{style:{marginBottom:10,fontSize:15},children:["Sales by ",r," (",n.length," entries)"]}),(0,e.jsx)("div",{style:{display:"flex",flexDirection:"column",gap:6},children:n.map((t,d)=>{let l=o>0?Number(t.revenue)/o*100:0;return(0,e.jsxs)("div",{style:{display:"flex",alignItems:"center",gap:8},children:[(0,e.jsx)("span",{style:{width:110,fontSize:12,flexShrink:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"},children:a(t)}),(0,e.jsx)("div",{style:{flex:1,background:"#f0f0f0",borderRadius:4,height:18},children:(0,e.jsx)("div",{style:{width:\`\${l}%\`,height:"100%",background:"#2563eb",borderRadius:4,minWidth:2}})}),(0,e.jsx)("span",{style:{width:80,textAlign:"right",fontSize:12,fontVariantNumeric:"tabular-nums"},children:Number(t.revenue).toLocaleString()})]},d)})})]})}var m=window.__MCP_DATA__??{group_by:"month",rows:[]};(0,s.createRoot)(document.getElementById("root")).render((0,e.jsx)(u,{...m}));})();
</script>
</body>
</html>`;

// KPI Dashboard card — shows 4 key business metrics at a glance.
// Intent: "how are we doing?", "show me a summary", "dashboard overview"
// Data: { total_orders, total_revenue, top_product, top_customer, currency, period }
export const kpiCardHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:14px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}.card{background:#2a2a2a!important;border-color:#444!important}}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.card{background:#f8f9fa;border:1px solid #e5e7eb;border-radius:8px;padding:14px}
.label{font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px}
.value{font-size:22px;font-weight:700;color:#1f2937;line-height:1.2}
.sub{font-size:11px;color:#9ca3af;margin-top:3px}
h3{margin-bottom:12px;font-size:15px;color:#374151}
</style>
</head>
<body>
<div id="root"></div>
<script>
var d=window.__MCP_DATA__||{};
var currency=d.currency||"PKR";
var period=d.period||"All time";
var root=document.getElementById("root");
root.innerHTML=
  '<h3>Sales Dashboard — '+period+'</h3>'+
  '<div class="grid">'+
    '<div class="card">'+
      '<div class="label">Total Revenue</div>'+
      '<div class="value">'+Number(d.total_revenue||0).toLocaleString()+'</div>'+
      '<div class="sub">'+currency+'</div>'+
    '</div>'+
    '<div class="card">'+
      '<div class="label">Total Orders</div>'+
      '<div class="value">'+Number(d.total_orders||0).toLocaleString()+'</div>'+
      '<div class="sub">orders placed</div>'+
    '</div>'+
    '<div class="card">'+
      '<div class="label">Top Product</div>'+
      '<div class="value" style="font-size:16px">'+String(d.top_product||"—")+'</div>'+
      '<div class="sub">by revenue</div>'+
    '</div>'+
    '<div class="card">'+
      '<div class="label">Top Customer</div>'+
      '<div class="value" style="font-size:16px">'+String(d.top_customer||"—")+'</div>'+
      '<div class="sub">by revenue</div>'+
    '</div>'+
  '</div>';
</script>
</body>
</html>`;

export const orderFormHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;font-size:14px;color:#111;background:#fff;padding:12px}
@media(prefers-color-scheme:dark){body{background:#1a1a1a;color:#eee}}
</style>
</head>
<body>
<div id="root"></div>
<script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
<script>var React = window.React;
var ReactDOM = window.ReactDOM;
var jsxRuntime = { jsx: React.createElement, jsxs: React.createElement, Fragment: React.Fragment };
"use strict";var __Widget=(()=>{var l=(r=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(r,{get:(s,a)=>(typeof require<"u"?require:s)[a]}):r)(function(r){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+r+'" is not supported')});var y=l("react-dom/client"),o=l("react"),e=l("react/jsx-runtime");function w(){let[r,s]=(0,o.useState)(""),[a,f]=(0,o.useState)(new Date().toISOString().slice(0,10)),[i,S]=(0,o.useState)(""),[m,v]=(0,o.useState)("1"),[p,d]=(0,o.useState)(null),[b,u]=(0,o.useState)(!1),h=async t=>{if(t.preventDefault(),!r||!i)return;u(!0),d(null),window.parent.postMessage({type:"mcp-tool-call",tool:"create_order",args:{customer_email:r,order_date:a,items:[{product_id:Number(i),quantity:Number(m)}]}},"*");let c=g=>{g.data?.type==="mcp-tool-result"&&(window.removeEventListener("message",c),u(!1),d(g.data.result??"Order created!"))};window.addEventListener("message",c),setTimeout(()=>{window.removeEventListener("message",c),u(!1),d("Order submitted \\u2014 check your orders list.")},5e3)},n={width:"100%",padding:"6px 8px",border:"1px solid #ccc",borderRadius:4,fontSize:14,marginBottom:10};return(0,e.jsxs)("div",{children:[(0,e.jsx)("h3",{style:{marginBottom:12,fontSize:15},children:"Create Order"}),(0,e.jsxs)("form",{onSubmit:h,children:[(0,e.jsx)("label",{style:{fontSize:12,color:"#555"},children:"Customer email"}),(0,e.jsx)("input",{style:n,type:"email",value:r,onChange:t=>s(t.target.value),placeholder:"ali@karachifoods.com",required:!0}),(0,e.jsx)("label",{style:{fontSize:12,color:"#555"},children:"Order date"}),(0,e.jsx)("input",{style:n,type:"date",value:a,onChange:t=>f(t.target.value),required:!0}),(0,e.jsx)("label",{style:{fontSize:12,color:"#555"},children:"Product ID"}),(0,e.jsx)("input",{style:n,type:"number",value:i,onChange:t=>S(t.target.value),placeholder:"1",min:"1",required:!0}),(0,e.jsx)("label",{style:{fontSize:12,color:"#555"},children:"Quantity"}),(0,e.jsx)("input",{style:n,type:"number",value:m,onChange:t=>v(t.target.value),min:"1",required:!0}),(0,e.jsx)("button",{style:{padding:"8px 16px",background:"#2563eb",color:"#fff",border:"none",borderRadius:4,cursor:"pointer",fontSize:14},type:"submit",disabled:b,children:b?"Submitting\\u2026":"Create Order"})]}),p&&(0,e.jsx)("p",{style:{marginTop:10,color:"#16a34a",fontSize:13},children:p})]})}(0,y.createRoot)(document.getElementById("root")).render((0,e.jsx)(w,{}));})();
</script>
</body>
</html>`;