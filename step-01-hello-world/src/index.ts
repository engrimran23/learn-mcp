import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";

function buildServer(): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-01",
    version: "0.1.0",
  });

  server.tool(
    "greet",
    "Returns a friendly greeting for the given name.",
    { name: z.string().min(1).describe("The name to greet") },
    async ({ name }) => ({
      content: [{ type: "text" as const, text: `Hello, ${name}! Welcome to Stockroom's MCP server.` }],
    })
  );

  server.tool(
    "get_time",
    "Returns the current date and time, optionally in a given IANA timezone.",
    {
      timezone: z
        .string()
        .optional()
        .describe("IANA timezone name, e.g. Asia/Karachi. Defaults to UTC."),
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
          content: [
            {
              type: "text" as const,
              text: `Invalid timezone "${tz}". Using UTC: ${now.toISOString()}`,
            },
          ],
        };
      }
    }
  );

  return server;
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname !== "/mcp") {
      return new Response("Not found", { status: 404 });
    }

    // A fresh server and transport are created for every request — stateless mode.
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    const server = buildServer();
    await server.connect(transport);
    return transport.handleRequest(request);
  },
};
