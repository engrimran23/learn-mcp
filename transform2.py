"""
Transform remaining server.tool() multi-line calls to server.registerTool()
"""
import re
import os

def find_matching_brace(s, start):
    """Find the matching closing brace/paren starting from position start (which should be '{' or '(')"""
    open_char = s[start]
    close_char = '}' if open_char == '{' else ')'
    depth = 0
    i = start
    in_string = False
    string_char = None
    while i < len(s):
        c = s[i]
        if in_string:
            if c == '\\':
                i += 2
                continue
            if c == string_char:
                in_string = False
        else:
            if c in ('"', "'", '`'):
                in_string = True
                string_char = c
            elif c == open_char:
                depth += 1
            elif c == close_char:
                depth -= 1
                if depth == 0:
                    return i
        i += 1
    return -1

def transform_server_tool_calls(content):
    """Transform all server.tool() calls to server.registerTool()"""
    result = []
    i = 0
    while i < len(content):
        # Look for server.tool(
        m = re.search(r'server\.tool\(', content[i:])
        if not m:
            result.append(content[i:])
            break

        pos = i + m.start()
        result.append(content[i:pos])

        # Now parse the tool call arguments
        # Find the opening paren
        paren_start = pos + len('server.tool(') - 1  # position of '('
        # Actually paren is at pos + len('server.tool')
        paren_start = pos + len('server.tool')  # this is the '(' position

        # We need to find all the top-level comma-separated arguments
        # args: name, description, schema, [hints,] handler

        # Skip whitespace after '('
        j = paren_start + 1
        while j < len(content) and content[j] in ' \t\n':
            j += 1

        # Parse name (string)
        if content[j] in ('"', "'", '`'):
            q = content[j]
            # Find end of string
            k = j + 1
            while k < len(content):
                if content[k] == '\\':
                    k += 2
                    continue
                if content[k] == q:
                    k += 1
                    break
                k += 1
            name = content[j:k]
            j = k
        else:
            # Shouldn't happen
            result.append(content[pos:pos + len('server.tool(')])
            i = pos + len('server.tool(')
            continue

        # Skip comma and whitespace
        while j < len(content) and content[j] in ' ,\t\n':
            j += 1

        # Parse description (string, possibly template literal)
        if content[j] in ('"', "'", '`'):
            q = content[j]
            k = j + 1
            while k < len(content):
                if content[k] == '\\':
                    k += 2
                    continue
                if content[k] == q:
                    k += 1
                    break
                k += 1
            desc = content[j:k]
            j = k
        else:
            result.append(content[pos:pos + len('server.tool(')])
            i = pos + len('server.tool(')
            continue

        # Skip comma and whitespace
        while j < len(content) and content[j] in ' ,\t\n':
            j += 1

        # Parse schema (object {...})
        if content[j] == '{':
            schema_start = j
            schema_end = find_matching_brace(content, j)
            schema = content[j:schema_end + 1]
            j = schema_end + 1
        else:
            result.append(content[pos:pos + len('server.tool(')])
            i = pos + len('server.tool(')
            continue

        # Skip comma and whitespace
        while j < len(content) and content[j] in ' ,\t\n':
            j += 1

        # Check if next arg is hints object { ...Hint... } or async
        # If it's { with Hint, skip it
        hint_obj = ''
        if content[j] == '{':
            # Peek to see if it contains 'Hint'
            hint_end = find_matching_brace(content, j)
            hint_candidate = content[j:hint_end + 1]
            if 'Hint' in hint_candidate:
                hint_obj = hint_candidate
                j = hint_end + 1
                # Skip comma and whitespace
                while j < len(content) and content[j] in ' ,\t\n':
                    j += 1

        # Now we expect 'async'
        # Rest of content is the handler function until the matching ')' at top level
        # Find the closing paren of the whole server.tool() call
        # Actually we just need everything from here to the matching close paren
        handler_start = j

        # Find the top-level closing paren
        # We need to track depth from paren_start
        close_paren = find_matching_brace(content, paren_start)
        handler_end = close_paren  # the ')' that closes server.tool(

        handler = content[handler_start:handler_end].rstrip()

        # Determine schema string
        schema_inner = schema[1:-1].strip()  # strip { }
        if schema_inner:
            schema_str = 'z.object({' + schema_inner + '})'
        else:
            schema_str = 'z.object({})'

        # Reconstruct as registerTool
        new_call = 'server.registerTool({}, {{\n      description: {},\n      inputSchema: {},\n    }}, {})'.format(
            name, desc, schema_str, handler
        )

        result.append(new_call)
        i = close_paren + 1

    return ''.join(result)

def transform_server_prompt_calls(content):
    """Transform server.prompt() calls to server.registerPrompt()"""
    result = []
    i = 0
    while i < len(content):
        m = re.search(r'server\.prompt\(', content[i:])
        if not m:
            result.append(content[i:])
            break

        pos = i + m.start()
        result.append(content[i:pos])

        paren_start = pos + len('server.prompt')
        j = paren_start + 1

        # Parse name
        while j < len(content) and content[j] in ' \t\n':
            j += 1

        if content[j] in ('"', "'"):
            q = content[j]
            k = j + 1
            while k < len(content):
                if content[k] == '\\': k += 2; continue
                if content[k] == q: k += 1; break
                k += 1
            name = content[j:k]
            j = k
        else:
            result.append(content[pos:pos + len('server.prompt(')])
            i = pos + len('server.prompt(')
            continue

        while j < len(content) and content[j] in ' ,\t\n':
            j += 1

        # Parse desc
        if content[j] in ('"', "'"):
            q = content[j]
            k = j + 1
            while k < len(content):
                if content[k] == '\\': k += 2; continue
                if content[k] == q: k += 1; break
                k += 1
            desc = content[j:k]
            j = k
        else:
            result.append(content[pos:pos + len('server.prompt(')])
            i = pos + len('server.prompt(')
            continue

        while j < len(content) and content[j] in ' ,\t\n':
            j += 1

        # Parse args schema
        if content[j] == '{':
            schema_end = find_matching_brace(content, j)
            schema = content[j:schema_end + 1]
            j = schema_end + 1
        else:
            result.append(content[pos:pos + len('server.prompt(')])
            i = pos + len('server.prompt(')
            continue

        while j < len(content) and content[j] in ' ,\t\n':
            j += 1

        close_paren = find_matching_brace(content, paren_start)
        handler = content[j:close_paren].rstrip()

        schema_inner = schema[1:-1].strip()
        schema_str = 'z.object({' + schema_inner + '})'

        new_call = 'server.registerPrompt({}, {{\n      description: {},\n      argsSchema: {},\n    }}, {})'.format(
            name, desc, schema_str, handler
        )

        result.append(new_call)
        i = close_paren + 1

    return ''.join(result)

base = r'C:\Users\lenovo\learn-mcp'
steps = [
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
    with open(path, 'r', encoding='utf-8') as f:
        content = f.read()

    original = content
    content = transform_server_tool_calls(content)
    content = transform_server_prompt_calls(content)

    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)

    # Count remaining
    remaining_tool = content.count('server.tool(')
    remaining_prompt = content.count('server.prompt(')
    print(f"{step}: server.tool={remaining_tool} server.prompt={remaining_prompt} {'OK' if remaining_tool==0 and remaining_prompt==0 else 'NEEDS CHECK'}")

print("Done!")
