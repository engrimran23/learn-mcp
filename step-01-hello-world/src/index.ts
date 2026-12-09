import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

function buildServer(): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-01",
    version: "0.1.0",
  });

  server.registerTool(
    "greet",
    {
      description: "Returns a friendly greeting for the given name.",
      inputSchema: z.object({ name: z.string().min(1).describe("The name to greet") }),
    },
    async ({ name }) => ({
      content: [{ type: "text" as const, text: `Hello, ${name}! Welcome to Stockroom's MCP server.` }],
    })
  );

  server.registerTool(
    "get_time",
    {
      description: "Returns the current date and time, optionally in a given IANA timezone.",
      inputSchema: z.object({
        timezone: z.string().optional().describe("IANA timezone name, e.g. Asia/Karachi. Defaults to UTC."),
      }),
    },
    async ({ timezone }) => {
      const tz = timezone ?? "UTC";
      const now = new Date();
      try {
        const formatted = new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZoneName: "short",
        }).format(now);
        return { content: [{ type: "text" as const, text: formatted }] };
      } catch {
        return {
          content: [{ type: "text" as const, text: `Invalid timezone "${tz}". Using UTC: ${now.toISOString()}` }],
        };
      }
    }
  );

  return server;
}

const mcpHandler = createMcpHandler(buildServer);

export default {
  fetch(request: Request, env: unknown, ctx: ExecutionContext): Response | Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== "/mcp") return new Response("Not found", { status: 404 });
    return mcpHandler(request, env, ctx);
  },
};
