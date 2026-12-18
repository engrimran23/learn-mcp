import re
import os

def transform_step(filepath, has_auth=True):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    original = content

    # 1. Fix imports
    content = content.replace(
        'import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";\nimport { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";',
        'import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";\nimport { createMcpHandler } from "agents/mcp/server";'
    )
    content = content.replace(
        'import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";\nimport { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";',
        'import { McpServer } from "@modelcontextprotocol/server";\nimport { createMcpHandler } from "agents/mcp/server";'
    )

    # 2. Convert compact inline server.tool() with 5 args (with hints like readOnlyHint, destructiveHint)
    # Pattern: server.tool("name","desc",{schema},{ someHint: val },async
    content = re.sub(
        r'server\.tool\(("(?:[^"\\]|\\.)*"|`[^`]*`)\s*,\s*("(?:[^"\\]|\\.)*"|`[^`]*`)\s*,\s*(\{[^{}]*\})\s*,\s*\{[^{}]*Hint[^{}]*\}\s*,\s*(async)',
        lambda m: 'server.registerTool({}, {{\n      description: {},\n      inputSchema: z.object({}),\n    }}, {}'.format(m.group(1), m.group(2), m.group(3), m.group(4)),
        content
    )

    # 3. Convert compact inline server.tool() with 4 args (no hints)
    # Pattern: server.tool("name","desc",{schema},async
    content = re.sub(
        r'server\.tool\(("(?:[^"\\]|\\.)*"|`[^`]*`)\s*,\s*("(?:[^"\\]|\\.)*"|`[^`]*`)\s*,\s*(\{[^{}]*\})\s*,\s*(async)',
        lambda m: 'server.registerTool({}, {{\n      description: {},\n      inputSchema: z.object({}),\n    }}, {}'.format(m.group(1), m.group(2), m.group(3), m.group(4)),
        content
    )

    # 4. Convert server.prompt() calls
    content = re.sub(
        r'server\.prompt\(("(?:[^"\\]|\\.)*")\s*,\s*("(?:[^"\\]|\\.)*")\s*,\s*(\{[^{}]*\})\s*,\s*(async)',
        lambda m: 'server.registerPrompt({}, {{\n      description: {},\n      argsSchema: z.object({}),\n    }}, {}'.format(m.group(1), m.group(2), m.group(3), m.group(4)),
        content
    )

    # 5. Fix the /mcp block - replace transport setup with createMcpHandler
    # Detect which ctx var is used
    if 'resolveTenant' in content:
        cv = 'tenantCtx'
        af = 'resolveTenant'
    else:
        cv = 'userCtx'
        af = 'authenticate'

    # Build the unauthorized response - extract from existing code
    unauth_match = re.search(
        r'if \(!' + cv + r'\) (return new Response\([^;]+\);)',
        content, re.DOTALL
    )

    if has_auth and unauth_match:
        unauth_resp = unauth_match.group(1)

        # Remove the old transport-based block
        old_pattern = (
            r'      const transport = new WebStandardStreamableHTTPServerTransport\(\{ sessionIdGenerator: undefined \}\);\s*'
            r'      const server = buildMcpServer\(env, ' + cv + r'\);\s*'
            r'      await server\.connect\(transport\);\s*'
            r'      const response = await transport\.handleRequest\(request\);\s*'
            r'      const newHeaders = new Headers\(response\.headers\);\s*'
            r'      newHeaders\.set\("Access-Control-Allow-Origin", "\*"\);\s*'
            r'      return new Response\(response\.body, \{ status: response\.status, headers: newHeaders \}\);\s*'
        )
        content = re.sub(old_pattern,
            '      return createMcpHandler(() => buildMcpServer(env, ' + cv + '))(request, env, ctx);\n    ',
            content)

    # 6. Fix fetch signature
    content = content.replace(
        'async fetch(request: Request, env: Env): Promise<Response>',
        'async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response>'
    )

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)

    changed = content != original
    print(f"{'Changed' if changed else 'Unchanged'}: {os.path.basename(os.path.dirname(os.path.dirname(filepath)))}")

base = r'C:\Users\lenovo\learn-mcp'
steps = [
    'step-04-auth',
    'step-05-relational-databases',
    'step-06-neon-production',
    'step-07-multi-tenancy',
    'step-08-semantic-search-pgvector',
    'step-09-generative-ui-mcp-apps',
    'step-10-skills-over-mcp',
    'step-11-durable-objects',
    'step-12-queues',
    'step-13-cloudflare-workflows',
    'step-14-tasks',
    'step-15-events',
    'step-16-security-hardening',
    'step-17-testing-and-observability',
    'step-18-deploy-and-test',
    'step-19-generative-ui-dashboard',
    'step-20-billing-and-distribution',
    'step-21-capstone-mcp-app',
]

for step in steps:
    path = os.path.join(base, step, 'src', 'index.ts')
    transform_step(path, has_auth=True)

print("All done!")
