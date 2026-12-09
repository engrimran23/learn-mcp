import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// This file shows a BADLY designed tool for comparison purposes.
// Do not use this in production.

export function addBadTools(server: McpServer) {
  server.registerTool(
    "do_stuff",
    {
      description: "Does stuff",
      inputSchema: z.object({
        a: z.string(),
        b: z.string(),
      }),
    },
    async ({ a, b }) => ({
      content: [{ type: "text" as const, text: `${a} ${b}` }],
    })
  );
}
