import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// This file shows a BADLY designed tool for comparison purposes.
// Do not use this in production.

export function addBadTools(server: McpServer) {
  server.registerTool(
    "do_stuff",           // vague name — model has no idea what this does
    {
      description: "Does stuff",         // useless description
      inputSchema: z.object({
        a: z.string(),      // no description, no constraints
        b: z.string(),      // is this required? what format?
      }),
    },
    async ({ a, b }) => ({
      content: [{ type: "text" as const, text: `${a} ${b}` }],
    })
  );
}
