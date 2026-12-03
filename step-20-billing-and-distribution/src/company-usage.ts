// CompanyUsage — one Durable Object per company (named org:<orgId>).
// Counts monthly tool calls atomically — concurrent calls are serialized by the DO.
// Resets on the first call of a new calendar month (UTC).
// Never crosses tenants: the name is derived from the company ID only.

export class CompanyUsage {
  private state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    const body = await request.json() as { action: string };

    switch (body.action) {
      case "increment": {
        const month = new Date().toISOString().slice(0, 7); // "YYYY-MM"
        const storedMonth = await this.state.storage.get<string>("month");

        // Reset counter on new month
        if (storedMonth !== month) {
          await this.state.storage.put("month", month);
          await this.state.storage.put("count", 0);
        }

        const count = (await this.state.storage.get<number>("count")) ?? 0;
        await this.state.storage.put("count", count + 1);
        return Response.json({ count: count + 1, month });
      }

      case "get": {
        const month = new Date().toISOString().slice(0, 7);
        const storedMonth = await this.state.storage.get<string>("month");
        if (storedMonth !== month) {
          return Response.json({ count: 0, month });
        }
        const count = (await this.state.storage.get<number>("count")) ?? 0;
        return Response.json({ count, month });
      }

      case "reset": {
        const month = new Date().toISOString().slice(0, 7);
        await this.state.storage.put("month", month);
        await this.state.storage.put("count", 0);
        return Response.json({ reset: true, month });
      }
    }

    return Response.json({ error: "Unknown action" }, { status: 400 });
  }
}
