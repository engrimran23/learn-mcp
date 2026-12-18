/**
 * Automated eval runner for Stockroom MCP server (step-17).
 * Sends prompts from evals.json to the Claude API via the MCP connector,
 * checks which tool was called, and reports pass/fail per prompt.
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-ant-... MCP_SERVER_URL=https://learn-mcp-step-17.stockroom-imran.workers.dev/mcp MCP_TOKEN=<bearer-token> node evals/run-evals.mjs
 *
 * Or set vars in .dev.vars and run: npm run evals
 */

import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));

// ── Load config ───────────────────────────────────────────────────────────────

function loadDevVars() {
  try {
    const content = readFileSync(join(__dir, "../.dev.vars"), "utf8");
    return Object.fromEntries(
      content.split("\n")
        .filter(l => l.includes("=") && !l.startsWith("#"))
        .map(l => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
    );
  } catch { return {}; }
}

const vars = loadDevVars();
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY ?? vars.ANTHROPIC_API_KEY ?? "";
const MCP_SERVER_URL    = process.env.MCP_SERVER_URL    ?? vars.MCP_SERVER_URL    ?? "https://learn-mcp-step-17.stockroom-imran.workers.dev/mcp";
const MCP_TOKEN         = process.env.MCP_TOKEN         ?? vars.MCP_TOKEN         ?? "";

if (!ANTHROPIC_API_KEY) {
  console.error("ERROR: ANTHROPIC_API_KEY not set. Add it to .dev.vars or export it.");
  process.exit(1);
}
if (!MCP_TOKEN) {
  console.error("ERROR: MCP_TOKEN not set. Add a valid Bearer token for the step-17 server to .dev.vars.");
  process.exit(1);
}

// ── Load eval cases ───────────────────────────────────────────────────────────

const cases = JSON.parse(readFileSync(join(__dir, "evals.json"), "utf8"));
const RUN_LIMIT = parseInt(process.env.EVAL_LIMIT ?? "10");
const toRun = cases.slice(0, RUN_LIMIT);

console.log(`\nRunning ${toRun.length} of ${cases.length} eval cases against:\n  ${MCP_SERVER_URL}\n`);

// ── Call Claude API with MCP connector ───────────────────────────────────────

async function runEval(evalCase) {
  const body = {
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    tools: [{
      type: "mcp",
      name: "stockroom",
      server_url: MCP_SERVER_URL,
      authorization_token: MCP_TOKEN,
    }],
    messages: [{ role: "user", content: evalCase.prompt }],
  };

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "mcp-client-2025-04-04",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    return { id: evalCase.id, status: "ERROR", error: err, prompt: evalCase.prompt };
  }

  const data = await res.json();
  const toolUses = (data.content ?? []).filter(b => b.type === "tool_use");
  const calledTools = toolUses.map(t => t.name);
  const calledTool = calledTools[0] ?? null;

  const pass = evalCase.expected_tool
    ? calledTools.includes(evalCase.expected_tool)
    : calledTools.length > 0;

  return {
    id: evalCase.id,
    prompt: evalCase.prompt,
    expected_tool: evalCase.expected_tool ?? "(any)",
    called_tools: calledTools,
    status: pass ? "PASS" : "FAIL",
    stop_reason: data.stop_reason,
  };
}

// ── Run all evals ─────────────────────────────────────────────────────────────

const results = [];
let passed = 0;

for (const ec of toRun) {
  process.stdout.write(`  [${ec.id}] ${ec.prompt.slice(0, 55).padEnd(55)} `);
  try {
    const r = await runEval(ec);
    results.push(r);
    if (r.status === "PASS") { passed++; process.stdout.write("✅ PASS\n"); }
    else if (r.status === "ERROR") { process.stdout.write(`❌ ERROR: ${r.error?.slice(0, 60)}\n`); }
    else { process.stdout.write(`❌ FAIL  expected=${r.expected_tool}  got=${r.called_tools.join(",") || "(none)"}\n`); }
  } catch (e) {
    results.push({ id: ec.id, status: "ERROR", error: String(e), prompt: ec.prompt });
    process.stdout.write(`❌ ERROR: ${e.message}\n`);
  }
  // Small delay to avoid rate-limiting
  await new Promise(r => setTimeout(r, 500));
}

// ── Write results ─────────────────────────────────────────────────────────────

const summary = {
  run_at: new Date().toISOString(),
  server: MCP_SERVER_URL,
  total: toRun.length,
  passed,
  failed: toRun.length - passed,
  pass_rate: `${Math.round((passed / toRun.length) * 100)}%`,
  results,
};

writeFileSync(join(__dir, "results-auto.json"), JSON.stringify(summary, null, 2));

console.log(`\n${"─".repeat(60)}`);
console.log(`Results: ${passed}/${toRun.length} passed (${summary.pass_rate})`);
console.log(`Written to: evals/results-auto.json`);

if (passed < toRun.length) process.exit(1);
