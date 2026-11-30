# Step 08: Semantic Search with pgvector

## Live MCP URL

https://learn-mcp-step-08.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-08-semantic-search-pgvector
npm install
npm run dev
```

Add your Neon connection string to `.dev.vars`:
```
NEON_URL=postgresql://...
```

## How to deploy

```bash
node migrate.mjs
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### pgvector setup
- `CREATE EXTENSION IF NOT EXISTS vector` on the step-08 Neon branch
- `policy_documents` table (org_id, doc_name) — tracks document metadata
- `policy_passages` table (org_id, doc_name, line_number, passage_text, embedding vector(1024)) — one row per rule
- `products` table extended with `description TEXT` and `embedding vector(1024)`
- HNSW index on `policy_passages.embedding` for fast similarity search
- RLS enforced on all new tables — same as every other table

### Workers AI binding
- `bge-m3` model (`@cf/baai/bge-m3`) — 1,024 dimensions
- Bound as `env.AI` in wrangler.toml

### New tools
- `add_policy_document` (admin) — splits document into one passage per line, embeds via Workers AI, stores in Neon
- `search_sales_policy` — embeds question, finds top-3 passages by cosine similarity, abstains below 0.65 threshold
- `find_products` — finds products by meaning from their descriptions
- `seed_product_embeddings` (admin) — embeds all 5 sample products with descriptions

### Abstain threshold
- Similarity < 0.65 → abstains with message: "The sales policy documents do not cover this question"
- Similarity ≥ 0.65 → returns cited passages (document, line, similarity score)

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅
