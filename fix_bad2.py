"""Fix bad-design.ts files - server.tool multiline format"""
import os
import sys
sys.path.insert(0, r'C:\Users\lenovo\learn-mcp')
from transform2 import transform_server_tool_calls, transform_server_prompt_calls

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
        continue

    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    content = transform_server_tool_calls(content)
    content = transform_server_prompt_calls(content)

    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)

    remaining = content.count('server.tool(')
    print(f"{step}: bad-design.ts done (server.tool remaining: {remaining})")

print("All done!")
