import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import {
  migrate, getUserByEmail, createUser, createTenant, createToken,
  getToken, getUserById, getTenantMembers, createAuthCode, consumeAuthCode,
  createClient, getClient,
} from "./db.js";
import {
  hashPassword, verifyPassword, generateId, generateToken,
  getAuthMetadata, loginPage, signupPage,
} from "./auth.js";

interface Env {
  NOTES: KVNamespace;
  DB: D1Database;
}

interface UserContext {
  userId: string;
  tenantId: string;
  role: "member" | "admin";
  email: string;
}

function noteKey(ctx: UserContext, noteId: string) {
  return `org:${ctx.tenantId}:user:${ctx.userId}:note:${noteId}`;
}

function notePrefix(ctx: UserContext) {
  return `org:${ctx.tenantId}:user:${ctx.userId}:note:`;
}

async function authenticate(request: Request, env: Env): Promise<UserContext | null> {
  const auth = request.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const tokenId = auth.slice(7);
  const token = await getToken(env.DB, tokenId);
  if (!token || token.expires_at < Date.now()) return null;
  const user = await getUserById(env.DB, token.user_id);
  if (!user) return null;
  return { userId: user.id, tenantId: user.tenant_id, role: user.role as "member" | "admin", email: user.email };
}

function buildMcpServer(env: Env, ctx: UserContext): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-04", version: "0.4.0" });

  server.tool("list_notes", "List your account notes.", {}, { readOnlyHint: true }, async () => {
    const prefix = notePrefix(ctx);
    const list = await env.NOTES.list({ prefix });
    if (list.keys.length === 0) return { content: [{ type: "text" as const, text: "No notes found." }], structuredContent: { notes: [] } };
    const notes = [];
    for (const key of list.keys) {
      const text = await env.NOTES.get(key.name);
      const id = key.name.replace(prefix, "");
      if (text) notes.push({ id, text });
    }
    return {
      content: [{ type: "text" as const, text: notes.map((n: {id: string, text: string}) => `[${n.id}] ${n.text}`).join("\n") }],
      structuredContent: { notes },
    };
  });

  server.tool("get_note", "Get a note by ID.", { id: z.string().min(1).max(100) }, { readOnlyHint: true }, async ({ id }) => {
    const text = await env.NOTES.get(noteKey(ctx, id));
    if (!text) return { content: [{ type: "text" as const, text: `Note "${id}" not found.` }], structuredContent: { error: "not_found" } };
    return { content: [{ type: "text" as const, text: `[${id}] ${text}` }], structuredContent: { id, text } };
  });

  server.tool("create_note", "Save a new note.", {
    id: z.string().min(1).max(100).describe("Short unique ID, e.g. 'karachi-foods-2026-11-29'"),
    text: z.string().min(1).max(500).describe("Note text, up to 500 characters"),
  }, async ({ id, text }) => {
    const existing = await env.NOTES.get(noteKey(ctx, id));
    if (existing) return { content: [{ type: "text" as const, text: `Note "${id}" already exists.` }], structuredContent: { error: "already_exists" } };
    await env.NOTES.put(noteKey(ctx, id), text);
    return { content: [{ type: "text" as const, text: `Note "${id}" saved.` }], structuredContent: { id, text, created: true } };
  });

  server.tool("delete_note", "Delete a note by ID.", { id: z.string().min(1).max(100) }, { destructiveHint: true }, async ({ id }) => {
    const existing = await env.NOTES.get(noteKey(ctx, id));
    if (!existing) return { content: [{ type: "text" as const, text: `Note "${id}" not found.` }], structuredContent: { error: "not_found" } };
    await env.NOTES.delete(noteKey(ctx, id));
    return { content: [{ type: "text" as const, text: `Note "${id}" deleted.` }], structuredContent: { id, deleted: true } };
  });

  server.tool("list_company_members", "Admin only: list all members of your company.", {}, { readOnlyHint: true }, async () => {
    if (ctx.role !== "admin") {
      return { content: [{ type: "text" as const, text: "Access denied. Only admins can list company members." }], structuredContent: { error: "forbidden" } };
    }
    const members = await getTenantMembers(env.DB, ctx.tenantId);
    return {
      content: [{ type: "text" as const, text: members.map((m: {email: string, role: string}) => `${m.email} (${m.role})`).join("\n") }],
      structuredContent: { members: members.map((m: {email: string, role: string}) => ({ email: m.email, role: m.role })) },
    };
  });

  server.resource("notes-list", "note://list", { description: "All your notes." }, async () => {
    const prefix = notePrefix(ctx);
    const list = await env.NOTES.list({ prefix });
    const notes = [];
    for (const key of list.keys) {
      const text = await env.NOTES.get(key.name);
      const id = key.name.replace(prefix, "");
      if (text) notes.push({ id, text });
    }
    const content = notes.length === 0 ? "No notes." : notes.map((n: {id: string, text: string}) => `[${n.id}] ${n.text}`).join("\n");
    return { contents: [{ uri: "note://list", mimeType: "text/plain", text: content }] };
  });

  server.resource("note-by-id", new ResourceTemplate("note://{id}", { list: undefined }), { description: "A single note by ID." }, async (uri, { id }) => {
    const noteId = Array.isArray(id) ? id[0] : id;
    const text = await env.NOTES.get(noteKey(ctx, noteId));
    return { contents: [{ uri: uri.href, mimeType: "text/plain", text: text ?? `Note "${noteId}" not found.` }] };
  });

  server.prompt("summarize_notes", "Summarize your notes.", { keyword: z.string().optional() }, async ({ keyword }) => {
    const filter = keyword ? ` Focus on notes mentioning "${keyword}".` : "";
    return {
      messages: [{
        role: "user" as const,
        content: { type: "text" as const, text: `Use list_notes to fetch all notes, then summarize them.${filter} Group by customer if possible.` },
      }],
    };
  });

  return server;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const baseUrl = `${url.protocol}//${url.host}`;

    try { await migrate(env.DB); } catch { /* already migrated */ }

    // OAuth discovery metadata
    if (url.pathname === "/.well-known/oauth-authorization-server") {
      return Response.json(getAuthMetadata(baseUrl), { headers: { "Access-Control-Allow-Origin": "*" } });
    }

    // Dynamic Client Registration — store client so we can validate redirect_uri later
    if (url.pathname === "/auth/register" && request.method === "POST") {
      let body: Record<string, unknown> = {};
      try { body = await request.json() as Record<string, unknown>; } catch { /* empty body */ }
      const redirectUris = (body.redirect_uris as string[]) ?? [];
      const clientId = generateId();
      const clientSecret = generateToken();
      const clientName = (body.client_name as string | undefined) ?? "MCP Client";
      await createClient(env.DB, clientId, clientSecret, redirectUris, clientName);
      return Response.json({
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uris: redirectUris,
        grant_types: ["authorization_code"],
        response_types: ["code"],
        token_endpoint_auth_method: "client_secret_post",
        client_name: clientName,
      }, { headers: { "Access-Control-Allow-Origin": "*" } });
    }

    // Sign-up page
    if (url.pathname === "/auth/signup" && request.method === "GET") {
      const params = Object.fromEntries(url.searchParams);
      return new Response(signupPage(baseUrl, params), { headers: { "Content-Type": "text/html" } });
    }

    // Sign-up form submit
    if (url.pathname === "/auth/signup" && request.method === "POST") {
      const form = await request.formData();
      const email = form.get("email") as string;
      const password = form.get("password") as string;
      const company = form.get("company") as string;
      const existing = await getUserByEmail(env.DB, email);
      if (existing) {
        return new Response("Email already registered.", { status: 400 });
      }
      const tenantId = generateId();
      const userId = generateId();
      await createTenant(env.DB, tenantId, company);
      await createUser(env.DB, { id: userId, email, password_hash: await hashPassword(password), tenant_id: tenantId, role: "admin" });
      const params = Object.fromEntries(url.searchParams);
      return new Response(loginPage(baseUrl, params), { headers: { "Content-Type": "text/html" } });
    }

    // Authorization endpoint GET — show login page
    if (url.pathname === "/auth/authorize" && request.method === "GET") {
      const params = Object.fromEntries(url.searchParams);
      return new Response(loginPage(baseUrl, params), { headers: { "Content-Type": "text/html" } });
    }

    // Authorization endpoint POST — handle login
    if (url.pathname === "/auth/authorize" && request.method === "POST") {
      const form = await request.formData();
      const email = form.get("email") as string;
      const password = form.get("password") as string;
      const redirectUri = url.searchParams.get("redirect_uri") ?? "";
      const state = url.searchParams.get("state") ?? "";
      const clientId = url.searchParams.get("client_id") ?? "";
      const codeChallenge = url.searchParams.get("code_challenge") ?? undefined;
      // Validate redirect_uri against registered client
      if (clientId) {
        const client = await getClient(env.DB, clientId);
        if (!client || (client.redirect_uris.length > 0 && !client.redirect_uris.includes(redirectUri))) {
          return new Response("Invalid redirect_uri for this client.", { status: 400 });
        }
      }
      const user = await getUserByEmail(env.DB, email);
      if (!user || !(await verifyPassword(password, user.password_hash))) {
        return new Response("Invalid email or password.", { status: 401 });
      }
      const code = generateToken();
      await createAuthCode(env.DB, code, user.id, user.tenant_id, redirectUri, codeChallenge);
      const redirect = new URL(redirectUri);
      redirect.searchParams.set("code", code);
      if (state) redirect.searchParams.set("state", state);
      return Response.redirect(redirect.toString(), 302);
    }

    // Token endpoint
    if (url.pathname === "/auth/token" && request.method === "POST") {
      const body = await request.formData().catch(() => null);
      const code = body?.get("code") as string;
      const codeVerifier = body?.get("code_verifier") as string | null;
      const redirectUri = body?.get("redirect_uri") as string | null;
      if (!code) return Response.json({ error: "invalid_request" }, { status: 400 });
      const result = await consumeAuthCode(env.DB, code);
      if (!result) return Response.json({ error: "invalid_grant" }, { status: 400 });
      // Validate redirect_uri matches what was used in authorization
      if (redirectUri && result.redirectUri && redirectUri !== result.redirectUri) {
        return Response.json({ error: "invalid_grant", error_description: "redirect_uri mismatch" }, { status: 400 });
      }
      // Validate PKCE if code_challenge was set
      if (result.codeChallenge) {
        if (!codeVerifier) return Response.json({ error: "invalid_request", error_description: "code_verifier required" }, { status: 400 });
        const verifierBytes = new TextEncoder().encode(codeVerifier);
        const challengeBytes = await crypto.subtle.digest("SHA-256", verifierBytes);
        const computedChallenge = btoa(String.fromCharCode(...new Uint8Array(challengeBytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
        if (computedChallenge !== result.codeChallenge) {
          return Response.json({ error: "invalid_grant", error_description: "PKCE verification failed" }, { status: 400 });
        }
      }
      const tokenId = generateToken();
      const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
      await createToken(env.DB, { id: tokenId, user_id: result.userId, tenant_id: result.tenantId, expires_at: expiresAt });
      return Response.json({ access_token: tokenId, token_type: "Bearer", expires_in: 86400 });
    }

    // Handle CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, MCP-Protocol-Version",
        },
      });
    }

    // MCP endpoint — requires valid token
    if (url.pathname === "/mcp") {
      const userCtx = await authenticate(request, env);
      if (!userCtx) {
        return new Response(JSON.stringify({ error: "unauthorized" }), {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": `Bearer realm="${baseUrl}"`,
            "Link": `<${baseUrl}/.well-known/oauth-authorization-server>; rel="oauth-authorization-server"`,
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
      const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      const server = buildMcpServer(env, userCtx);
      await server.connect(transport);
      const response = await transport.handleRequest(request);
      const newHeaders = new Headers(response.headers);
      newHeaders.set("Access-Control-Allow-Origin", "*");
      return new Response(response.body, { status: response.status, headers: newHeaders });
    }

    return new Response("Not found", { status: 404 });
  },
};
