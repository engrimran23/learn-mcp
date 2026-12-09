import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

interface Env {
  NOTES: KVNamespace;
}

interface Note {
  id: string;
  text: string;
}

function buildServer(env: Env): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-03",
    version: "0.3.0",
  });

  // ─── TOOLS ───────────────────────────────────────────────────────────────

  server.registerTool(
    "list_notes",
    {
      description: "List all saved account notes. Use this before creating a note to avoid duplicates, or when the user asks to see all notes.",
      inputSchema: z.object({}),
    },
    async () => {
      const list = await env.NOTES.list();
      if (list.keys.length === 0) {
        return {
          content: [{ type: "text" as const, text: "No notes found." }],
          structuredContent: { notes: [] },
        };
      }
      const notes: Note[] = [];
      for (const key of list.keys) {
        const text = await env.NOTES.get(key.name);
        if (text) notes.push({ id: key.name, text });
      }
      const summary = notes.map((n) => `[${n.id}] ${n.text}`).join("\n");
      return {
        content: [{ type: "text" as const, text: summary }],
        structuredContent: { notes },
      };
    }
  );

  server.registerTool(
    "get_note",
    {
      description: "Get a single account note by its ID. Use this when you know the note ID and need its full text.",
      inputSchema: z.object({ id: z.string().min(1).max(100).describe("The note ID to retrieve") }),
    },
    async ({ id }) => {
      const text = await env.NOTES.get(id);
      if (!text) {
        return {
          content: [{ type: "text" as const, text: `Note "${id}" not found. Use list_notes to see available notes.` }],
          structuredContent: { error: "not_found", id },
        };
      }
      return {
        content: [{ type: "text" as const, text: `[${id}] ${text}` }],
        structuredContent: { id, text },
      };
    }
  );

  server.registerTool(
    "create_note",
    {
      description: "Save a new account note. Use this to record a customer interaction, follow-up, or reminder. The ID should be short and descriptive (e.g. 'karachi-foods-2026-11-29').",
      inputSchema: z.object({
        id: z.string().min(1).max(100).describe("A short, unique ID for this note, e.g. 'karachi-foods-2026-11-29'"),
        text: z.string().min(1).max(500).describe("The note text, up to 500 characters"),
      }),
    },
    async ({ id, text }) => {
      const existing = await env.NOTES.get(id);
      if (existing) {
        return {
          content: [{ type: "text" as const, text: `A note with ID "${id}" already exists. Use a different ID or delete the existing note first.` }],
          structuredContent: { error: "already_exists", id },
        };
      }
      await env.NOTES.put(id, text);
      // Notify clients that the resource list has changed
      await server.sendResourceListChanged();
      return {
        content: [{ type: "text" as const, text: `Note "${id}" saved.` }],
        structuredContent: { id, text, created: true },
      };
    }
  );

  server.registerTool(
    "delete_note",
    {
      description: "Permanently delete an account note by its ID. This cannot be undone. Use list_notes first to confirm the ID.",
      inputSchema: z.object({ id: z.string().min(1).max(100).describe("The note ID to delete") }),
    },
    async ({ id }) => {
      const existing = await env.NOTES.get(id);
      if (!existing) {
        return {
          content: [{ type: "text" as const, text: `Note "${id}" not found. Use list_notes to see available notes.` }],
          structuredContent: { error: "not_found", id },
        };
      }
      await env.NOTES.delete(id);
      // Notify clients that the resource list has changed
      await server.sendResourceListChanged();
      return {
        content: [{ type: "text" as const, text: `Note "${id}" deleted.` }],
        structuredContent: { id, deleted: true },
      };
    }
  );

  // ─── RESOURCES ───────────────────────────────────────────────────────────

  // List all notes as resources
  server.registerResource(
    "notes-list",
    "note://list",
    { description: "A list of all saved account notes." },
    async () => {
      const list = await env.NOTES.list();
      const notes: Note[] = [];
      for (const key of list.keys) {
        const text = await env.NOTES.get(key.name);
        if (text) notes.push({ id: key.name, text });
      }
      const content = notes.length === 0
        ? "No notes found."
        : notes.map((n) => `[${n.id}] ${n.text}`).join("\n");
      return {
        contents: [{ uri: "note://list", mimeType: "text/plain", text: content }],
      };
    }
  );

  // Resource template: note://{id} — one note by ID
  server.registerResource(
    "note-by-id",
    new ResourceTemplate("note://{id}", { list: undefined }),
    { description: "A single account note by its ID. Use note://{id} where id is the note's ID." },
    async (uri, { id }) => {
      const noteId = Array.isArray(id) ? id[0] : id;
      const text = await env.NOTES.get(noteId);
      if (!text) {
        return {
          contents: [{ uri: uri.href, mimeType: "text/plain", text: `Note "${noteId}" not found.` }],
        };
      }
      return {
        contents: [{ uri: uri.href, mimeType: "text/plain", text }],
      };
    }
  );

  // ─── PROMPTS ─────────────────────────────────────────────────────────────

  server.registerPrompt(
    "summarize_notes",
    {
      description: "Summarize all account notes, optionally filtered by a keyword.",
      argsSchema: z.object({ keyword: z.string().optional().describe("Optional keyword to filter notes before summarizing") }),
    },
    async ({ keyword }) => {
      const filter = keyword
        ? ` Focus only on notes that mention "${keyword}".`
        : "";
      return {
        messages: [
          {
            role: "user" as const,
            content: {
              type: "text" as const,
              text: `Use the list_notes tool to fetch all account notes, then write a short summary of what the team has been doing.${filter} Group by customer if possible.`,
            },
          },
        ],
      };
    }
  );

  return server;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== "/mcp") return new Response("Not found", { status: 404 });
    return createMcpHandler(() => buildServer(env))(request, env, ctx);
  },
};
