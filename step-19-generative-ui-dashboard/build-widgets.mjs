import esbuild from "esbuild";
import { writeFileSync, mkdirSync } from "fs";

mkdirSync("dist-widgets", { recursive: true });

const widgets = ["OrdersTable", "SalesChart", "OrderForm", "KpiCard"];
const outputs = {};

for (const name of widgets) {
  // Build only the component code — React is loaded from CDN
  const result = await esbuild.build({
    entryPoints: [`src/widgets/${name}.tsx`],
    bundle: true,
    write: false,
    format: "iife",
    globalName: "__Widget",
    jsx: "automatic",
    jsxImportSource: "react",
    minify: true,
    define: {
      "process.env.NODE_ENV": '"production"',
      "__DEV__": "false",
    },
    external: ["react", "react-dom", "react/jsx-runtime"],
    banner: {
      js: [
        "var React = window.React;",
        "var ReactDOM = window.ReactDOM;",
        "var jsxRuntime = { jsx: React.createElement, jsxs: React.createElement, Fragment: React.Fragment };",
      ].join("\n"),
    },
  });

  const js = result.outputFiles[0].text;

  const html = `<!DOCTYPE html>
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
<script>${js}</script>
</body>
</html>`;

  writeFileSync(`dist-widgets/${name}.html`, html);
  outputs[name] = html;
  console.log(`Built ${name}.html (${(html.length / 1024).toFixed(1)} KB)`);
}

// Write a TypeScript file that exports the HTML strings as constants
const ts = Object.entries(outputs).map(([name, html]) => {
  const key = name.charAt(0).toLowerCase() + name.slice(1) + "Html";
  const escaped = html.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
  return `export const ${key} = \`${escaped}\`;`;
}).join("\n\n");

writeFileSync("src/widgets.ts", ts);
console.log("Written src/widgets.ts");
