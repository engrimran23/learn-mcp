export const inventoryDashboardHtml = `<!DOCTYPE html>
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
"use strict";var __Widget=(()=>{var l=(o=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(o,{get:(a,t)=>(typeof require<"u"?require:a)[t]}):o)(function(o){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+o+'" is not supported')});var r=l("react-dom/client"),e=l("react/jsx-runtime");function n(){let o=window.__MCP_DATA__??{total_skus:0,low_stock_count:0,total_value:0,open_pos:0,currency:"PKR"},a=[{label:"Total SKUs",value:o.total_skus,color:"#0070f3"},{label:"Low Stock",value:o.low_stock_count,color:o.low_stock_count>0?"#e53e3e":"#38a169"},{label:"Stock Value",value:\`\${o.currency} \${Number(o.total_value).toLocaleString()}\`,color:"#0070f3"},{label:"Open POs",value:o.open_pos,color:"#805ad5"}];return(0,e.jsx)("div",{style:{display:"grid",gridTemplateColumns:"repeat(2, 1fr)",gap:12,padding:4},children:a.map(t=>(0,e.jsxs)("div",{style:{background:"#f7f8fa",border:"1px solid #e2e8f0",borderRadius:8,padding:"12px 16px"},children:[(0,e.jsx)("div",{style:{fontSize:12,color:"#718096",marginBottom:4},children:t.label}),(0,e.jsx)("div",{style:{fontSize:22,fontWeight:700,color:t.color},children:t.value})]},t.label))})}(0,r.createRoot)(document.getElementById("root")).render((0,e.jsx)(n,{}));})();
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
"use strict";var __Widget=(()=>{var n=(o=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(o,{get:(r,e)=>(typeof require<"u"?require:r)[e]}):o)(function(o){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+o+'" is not supported')});var l=n("react-dom/client"),t=n("react/jsx-runtime");function s(){let r=(window.__MCP_DATA__??{products:[]}).products??[];return(0,t.jsx)("div",{style:{overflowX:"auto"},children:(0,t.jsxs)("table",{style:{width:"100%",borderCollapse:"collapse",fontSize:13},children:[(0,t.jsx)("thead",{children:(0,t.jsx)("tr",{style:{background:"#f7f8fa",borderBottom:"2px solid #e2e8f0"},children:["SKU","Name","Stock","Reorder","Status","Supplier"].map(e=>(0,t.jsx)("th",{style:{padding:"8px 10px",textAlign:"left",fontWeight:600,color:"#4a5568"},children:e},e))})}),(0,t.jsxs)("tbody",{children:[r.length===0&&(0,t.jsx)("tr",{children:(0,t.jsx)("td",{colSpan:6,style:{padding:16,textAlign:"center",color:"#718096"},children:"No products found."})}),r.map((e,a)=>{let d=e.current_stock<=e.reorder_level;return(0,t.jsxs)("tr",{style:{background:a%2===0?"#fff":"#f7f8fa",borderBottom:"1px solid #e2e8f0"},children:[(0,t.jsx)("td",{style:{padding:"7px 10px",fontFamily:"monospace",color:"#4a5568"},children:e.sku}),(0,t.jsx)("td",{style:{padding:"7px 10px",fontWeight:500},children:e.name}),(0,t.jsx)("td",{style:{padding:"7px 10px",fontWeight:700,color:d?"#e53e3e":"#2d3748"},children:e.current_stock}),(0,t.jsx)("td",{style:{padding:"7px 10px",color:"#718096"},children:e.reorder_level}),(0,t.jsx)("td",{style:{padding:"7px 10px"},children:(0,t.jsx)("span",{style:{display:"inline-block",padding:"2px 8px",borderRadius:12,fontSize:11,fontWeight:600,background:d?"#fff5f5":"#f0fff4",color:d?"#e53e3e":"#38a169"},children:d?"Low":"OK"})}),(0,t.jsx)("td",{style:{padding:"7px 10px",color:"#718096",fontSize:12},children:e.supplier_name})]},e.id)})]})]})})}(0,l.createRoot)(document.getElementById("root")).render((0,t.jsx)(s,{}));})();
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
"use strict";var __Widget=(()=>{var a=(t=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(t,{get:(n,o)=>(typeof require<"u"?require:n)[o]}):t)(function(t){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+t+'" is not supported')});var s=a("react-dom/client"),e=a("react/jsx-runtime"),i={draft:"#805ad5",sent:"#0070f3",received:"#38a169",cancelled:"#e53e3e"};function p(){let t=window.__MCP_DATA__??{id:0,supplier_name:"",status:"draft",created_at:"",expected_delivery:"",notes:"",items:[]},n=(t.items??[]).reduce((d,r)=>d+r.qty_ordered*Number(r.unit_cost),0),o=i[t.status]??"#718096";return(0,e.jsxs)("div",{style:{border:"1px solid #e2e8f0",borderRadius:10,overflow:"hidden",fontSize:13},children:[(0,e.jsxs)("div",{style:{background:"#f7f8fa",padding:"10px 16px",borderBottom:"1px solid #e2e8f0",display:"flex",justifyContent:"space-between",alignItems:"center"},children:[(0,e.jsxs)("div",{children:[(0,e.jsxs)("span",{style:{fontWeight:700,fontSize:15},children:["PO #",t.id]}),(0,e.jsx)("span",{style:{marginLeft:8,color:"#718096"},children:t.supplier_name})]}),(0,e.jsx)("span",{style:{padding:"3px 10px",borderRadius:12,fontSize:11,fontWeight:700,background:o+"22",color:o},children:t.status.toUpperCase()})]}),(0,e.jsxs)("div",{style:{padding:"8px 16px",display:"flex",gap:20,color:"#718096",borderBottom:"1px solid #e2e8f0",fontSize:12},children:[t.created_at&&(0,e.jsxs)("span",{children:["Created: ",t.created_at.slice(0,10)]}),t.expected_delivery&&(0,e.jsxs)("span",{children:["Expected: ",t.expected_delivery.slice(0,10)]}),t.notes&&(0,e.jsxs)("span",{children:["Note: ",t.notes]})]}),(0,e.jsxs)("table",{style:{width:"100%",borderCollapse:"collapse"},children:[(0,e.jsx)("thead",{children:(0,e.jsx)("tr",{style:{background:"#f7f8fa"},children:["Product","Qty Ordered","Unit Cost","Received"].map(d=>(0,e.jsx)("th",{style:{padding:"7px 12px",textAlign:"left",fontWeight:600,color:"#4a5568",fontSize:12},children:d},d))})}),(0,e.jsx)("tbody",{children:(t.items??[]).map((d,r)=>(0,e.jsxs)("tr",{style:{borderTop:"1px solid #e2e8f0"},children:[(0,e.jsx)("td",{style:{padding:"7px 12px"},children:d.product_name}),(0,e.jsx)("td",{style:{padding:"7px 12px"},children:d.qty_ordered}),(0,e.jsxs)("td",{style:{padding:"7px 12px"},children:["PKR ",Number(d.unit_cost).toLocaleString()]}),(0,e.jsx)("td",{style:{padding:"7px 12px",color:d.qty_received>=d.qty_ordered?"#38a169":"#718096"},children:d.qty_received??0})]},r))})]}),(0,e.jsxs)("div",{style:{padding:"10px 16px",textAlign:"right",fontWeight:700,borderTop:"1px solid #e2e8f0",background:"#f7f8fa"},children:["Total: PKR ",n.toLocaleString()]})]})}(0,s.createRoot)(document.getElementById("root")).render((0,e.jsx)(p,{}));})();
</script>
</body>
</html>`;