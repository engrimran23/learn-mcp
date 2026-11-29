# Step 04: Adding Authorization

## Live MCP URL

https://learn-mcp-step-04.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-04-auth
npm install
npm run dev
```

## How to deploy

```bash
npx wrangler deploy
```

## OAuth Flow

1. Client discovers auth server at `/.well-known/oauth-authorization-server`
2. Client registers via Dynamic Client Registration at `/auth/register`
3. User is redirected to `/auth/authorize` to sign in
4. Server issues an authorization code and redirects back to client
5. Client exchanges code for access token at `/auth/token`
6. Client sends Bearer token with every `/mcp` request

## Key Concepts

- **OAuth 2.1** — standard sign-in protocol MCP uses for remote servers
- **D1 Database** — stores users, tenants, tokens and auth codes
- **Multi-tenancy** — each user belongs to a company (tenant); notes are prefixed with `org:<tenantId>:user:<userId>:note:<noteId>`
- **Roles** — first user of a company is `admin`; others are `member`
- **list_company_members** — admin-only tool, returns 403 for members

## Security

- Tokens expire after 24 hours
- Auth codes expire after 5 minutes and are single-use
- Each user only sees their own notes (KV key prefix isolation)
- `/mcp` returns 401 with OAuth discovery link when token is missing

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅
