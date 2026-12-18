"""Fix bad-design.ts files in all steps"""
import os
import re

base = r'C:\Users\lenovo\learn-mcp'
steps = [
    'step-03-resources-and-prompts',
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
    path = os.path.join(base, step, 'src', 'bad-design.ts')
    if not os.path.exists(path):
        print(f"Skip (no bad-design.ts): {step}")
        continue

    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    # Fix import
    content = content.replace(
        'import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";',
        'import { McpServer } from "@modelcontextprotocol/server";'
    )
    content = content.replace(
        'import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";',
        'import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";'
    )

    # Fix server.tool( calls - simple pattern in bad-design.ts
    # Replace server.tool("name", "desc", { schema }, async (args) => { ... })
    # with registerTool format
    content = re.sub(
        r'server\.tool\(\s*\n?\s*("(?:[^"\\]|\\.)*")\s*,\s*\n?\s*("(?:[^"\\]|\\.)*"|`[^`]*`)\s*,\s*\n?\s*(\{[^}]*\})\s*,\s*\n?\s*(async)',
        lambda m: 'server.registerTool({}, {{\n      description: {},\n      inputSchema: z.object({}),\n    }}, {}'.format(
            m.group(1), m.group(2), m.group(3), m.group(4)
        ),
        content
    )

    # Also fix { readOnlyHint: ... } style with 5 args
    content = re.sub(
        r'server\.tool\(\s*\n?\s*("(?:[^"\\]|\\.)*")\s*,\s*\n?\s*("(?:[^"\\]|\\.)*")\s*,\s*\n?\s*(\{[^}]*\})\s*,\s*\n?\s*\{[^}]*\}\s*,\s*\n?\s*(async)',
        lambda m: 'server.registerTool({}, {{\n      description: {},\n      inputSchema: z.object({}),\n    }}, {}'.format(
            m.group(1), m.group(2), m.group(3), m.group(4)
        ),
        content
    )

    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)

    remaining = content.count('@modelcontextprotocol/sdk')
    print(f"{step}: bad-design.ts fixed (remaining SDK refs: {remaining})")

print("Done!")
