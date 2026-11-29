# Tool Design: Bad vs Good

## Bad Design

```ts
server.tool(
  "do_stuff",
  "Does stuff",
  { a: z.string(), b: z.string() },
  async ({ a, b }) => ({ content: [{ type: "text", text: `${a} ${b}` }] })
);
```

**Problems:**
- Vague name `do_stuff` — model can't tell what it does
- Description "Does stuff" gives zero context
- Fields `a` and `b` have no descriptions or constraints
- No error handling
- No annotations — host doesn't know if it's safe or destructive
- Returns plain text with no structured content

## Good Design

```ts
server.tool(
  "create_note",
  "Save a new account note. Use this to record a customer interaction, follow-up, or reminder.",
  {
    id: z.string().min(1).max(100).describe("A short, unique ID, e.g. 'karachi-foods-2026-11-29'"),
    text: z.string().min(1).max(500).describe("The note text, up to 500 characters"),
  },
  async ({ id, text }) => { ... }
);
```

**Why it works better:**
- Clear name `create_note` — model knows exactly when to call it
- Description explains the purpose and when to use it
- Input fields have descriptions, min/max limits and examples
- Returns both human-readable text AND structured JSON
- Error messages tell the model what to do next (e.g. "use list_notes first")
- Annotations (`readOnlyHint`, `destructiveHint`) tell the host which tools are safe
