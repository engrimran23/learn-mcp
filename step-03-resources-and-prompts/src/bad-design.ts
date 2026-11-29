import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

// This file shows a BADLY designed tool for comparison purposes.
// Do not use this in production.

export function addBadTools(server: McpServer) {
  server.tool(
    "do_stuff",           // vague name — model has no idea what this does
    "Does stuff",         // useless description
    {
      a: z.string(),      // no description, no constraints
      b: z.string(),      // is this required? what format?
    },
    async ({ a, b }) => ({
      content: [{ type: "text" as const, text: `${a} ${b}` }],
    })
  );
}
