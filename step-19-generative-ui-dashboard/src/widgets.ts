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
"use strict";var __Widget=(()=>{var n=(t=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(t,{get:(d,r)=>(typeof require<"u"?require:d)[r]}):t)(function(t){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+t+'" is not supported')});var o=n("react-dom/client");function p({orders:t,next_cursor:d,has_more:r}){return React.createElement("div",null,React.createElement("h3",{style:{marginBottom:10,fontSize:15}},"Orders (",t.length,")"),React.createElement("table",{style:{width:"100%",borderCollapse:"collapse"}},React.createElement("thead",null,React.createElement("tr",{style:{borderBottom:"2px solid #ddd",textAlign:"left"}},React.createElement("th",{style:{padding:"6px 8px"}},"ID"),React.createElement("th",{style:{padding:"6px 8px"}},"Date"),React.createElement("th",{style:{padding:"6px 8px"}},"Customer"),React.createElement("th",{style:{padding:"6px 8px"}},"City"),React.createElement("th",{style:{padding:"6px 8px"}},"Items"),React.createElement("th",{style:{padding:"6px 8px",textAlign:"right"}},"Total"))),React.createElement("tbody",null,t.map(e=>React.createElement("tr",{key:e.id,style:{borderBottom:"1px solid #eee"}},React.createElement("td",{style:{padding:"6px 8px",color:"#888"}},"#",e.id),React.createElement("td",{style:{padding:"6px 8px"}},e.order_date),React.createElement("td",{style:{padding:"6px 8px",fontWeight:500}},e.customer),React.createElement("td",{style:{padding:"6px 8px"}},e.city),React.createElement("td",{style:{padding:"6px 8px"}},e.item_count),React.createElement("td",{style:{padding:"6px 8px",textAlign:"right",fontVariantNumeric:"tabular-nums"}},Number(e.total).toLocaleString()))))),r&&React.createElement("p",{style:{marginTop:8,color:"#888",fontSize:12}},"More orders available \\u2014 cursor: ",d))}var a=window.__MCP_DATA__??{orders:[],next_cursor:null,has_more:!1};(0,o.createRoot)(document.getElementById("root")).render(React.createElement(p,{...a}));})();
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
"use strict";var __Widget=(()=>{var d=(t=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(t,{get:(r,n)=>(typeof require<"u"?require:r)[n]}):t)(function(t){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+t+'" is not supported')});var o=d("react-dom/client");function u({group_by:t,rows:r}){let n=Math.max(...r.map(e=>Number(e.revenue))),i=e=>e.period??e.product??e.customer??"";return React.createElement("div",null,React.createElement("h3",{style:{marginBottom:10,fontSize:15}},"Sales by ",t," (",r.length," entries)"),React.createElement("div",{style:{display:"flex",flexDirection:"column",gap:6}},r.map((e,s)=>{let a=n>0?Number(e.revenue)/n*100:0;return React.createElement("div",{key:s,style:{display:"flex",alignItems:"center",gap:8}},React.createElement("span",{style:{width:110,fontSize:12,flexShrink:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}},i(e)),React.createElement("div",{style:{flex:1,background:"#f0f0f0",borderRadius:4,height:18}},React.createElement("div",{style:{width:\`\${a}%\`,height:"100%",background:"#2563eb",borderRadius:4,minWidth:2}})),React.createElement("span",{style:{width:80,textAlign:"right",fontSize:12,fontVariantNumeric:"tabular-nums"}},Number(e.revenue).toLocaleString()))})))}var l=window.__MCP_DATA__??{group_by:"month",rows:[]};(0,o.createRoot)(document.getElementById("root")).render(React.createElement(u,{...l}));})();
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
"use strict";var __Widget=(()=>{var b=(t=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(t,{get:(n,o)=>(typeof require<"u"?require:n)[o]}):t)(function(t){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+t+'" is not supported')});var g=b("react-dom/client"),r=b("react");function h(){let[t,n]=(0,r.useState)(""),[o,y]=(0,r.useState)(new Date().toISOString().slice(0,10)),[l,f]=(0,r.useState)(""),[u,S]=(0,r.useState)("1"),[c,s]=(0,r.useState)(null),[m,i]=(0,r.useState)(!1),v=async e=>{if(e.preventDefault(),!t||!l)return;i(!0),s(null),window.parent.postMessage({type:"mcp-tool-call",tool:"create_order",args:{customer_email:t,order_date:o,items:[{product_id:Number(l),quantity:Number(u)}]}},"*");let d=p=>{p.data?.type==="mcp-tool-result"&&(window.removeEventListener("message",d),i(!1),s(p.data.result??"Order created!"))};window.addEventListener("message",d),setTimeout(()=>{window.removeEventListener("message",d),i(!1),s("Order submitted \\u2014 check your orders list.")},5e3)},a={width:"100%",padding:"6px 8px",border:"1px solid #ccc",borderRadius:4,fontSize:14,marginBottom:10};return React.createElement("div",null,React.createElement("h3",{style:{marginBottom:12,fontSize:15}},"Create Order"),React.createElement("form",{onSubmit:v},React.createElement("label",{style:{fontSize:12,color:"#555"}},"Customer email"),React.createElement("input",{style:a,type:"email",value:t,onChange:e=>n(e.target.value),placeholder:"ali@karachifoods.com",required:!0}),React.createElement("label",{style:{fontSize:12,color:"#555"}},"Order date"),React.createElement("input",{style:a,type:"date",value:o,onChange:e=>y(e.target.value),required:!0}),React.createElement("label",{style:{fontSize:12,color:"#555"}},"Product ID"),React.createElement("input",{style:a,type:"number",value:l,onChange:e=>f(e.target.value),placeholder:"1",min:"1",required:!0}),React.createElement("label",{style:{fontSize:12,color:"#555"}},"Quantity"),React.createElement("input",{style:a,type:"number",value:u,onChange:e=>S(e.target.value),min:"1",required:!0}),React.createElement("button",{style:{padding:"8px 16px",background:"#2563eb",color:"#fff",border:"none",borderRadius:4,cursor:"pointer",fontSize:14},type:"submit",disabled:m},m?"Submitting\\u2026":"Create Order")),c&&React.createElement("p",{style:{marginTop:10,color:"#16a34a",fontSize:13}},c))}(0,g.createRoot)(document.getElementById("root")).render(React.createElement(h,null));})();
</script>
</body>
</html>`;

export const kpiCardHtml = `<!DOCTYPE html>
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
"use strict";var __Widget=(()=>{var l=(t=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(t,{get:(e,r)=>(typeof require<"u"?require:e)[r]}):t)(function(t){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+t+'" is not supported')});var a=l("react-dom/client");function i(){let t=window.__MCP_DATA__,e=t?JSON.parse(t):null,r=e?[{label:"Revenue",value:\`\${e.currency} \${Number(e.total_revenue).toLocaleString()}\`},{label:"Orders",value:String(e.total_orders)},{label:"Top Product",value:e.top_product},{label:"Top Customer",value:e.top_customer}]:[];return React.createElement("div",{style:{fontFamily:"system-ui,sans-serif",padding:16}},React.createElement("h2",{style:{fontSize:16,fontWeight:600,marginBottom:12,color:"#374151"}},"KPI Dashboard ",e?\`\\xB7 \${e.period}\`:""),r.length===0?React.createElement("p",{style:{color:"#6b7280",fontSize:13}},"No data available."):React.createElement("div",{style:{display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:12}},r.map(o=>React.createElement("div",{key:o.label,style:{background:"#f9fafb",border:"1px solid #e5e7eb",borderRadius:8,padding:"12px 16px"}},React.createElement("div",{style:{fontSize:11,color:"#6b7280",textTransform:"uppercase",letterSpacing:"0.05em"}},o.label),React.createElement("div",{style:{fontSize:20,fontWeight:700,color:"#111827",marginTop:4}},o.value)))))}var n=(0,a.createRoot)(document.getElementById("root"));n.render(React.createElement(i,null));})();
</script>
</body>
</html>`;