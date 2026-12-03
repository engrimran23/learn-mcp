import { WorkflowEntrypoint, WorkflowStep, WorkflowEvent } from "cloudflare:workers";
import postgres from "postgres";
import { getUserById } from "./db.js";

export interface SalesReportParams {
  reportId: string;
  orgId: string;
  userId: string;
  neonUrl: string;
}

interface Env {
  DB: D1Database;
  HYPERDRIVE: { connectionString: string };
  NEON_URL: string;
}

export class SalesReportWorkflow extends WorkflowEntrypoint<Env, SalesReportParams> {
  async run(event: WorkflowEvent<SalesReportParams>, step: WorkflowStep) {
    const { reportId, orgId, userId, neonUrl } = event.payload;
    const connStr = (this.env as any).HYPERDRIVE?.connectionString ?? neonUrl;

    // ── Step 1: Read a year of orders ──────────────────────────────────────
    const summary = await step.do("read-sales-data", async () => {
      const sql = postgres(connStr, { max: 1, fetch_types: false });
      try {
        const rows = await sql.begin(async (tx) => {
          await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
          return tx`
            SELECT
              TO_CHAR(o.order_date, 'YYYY-MM') AS month,
              p.name AS product,
              c.name AS customer,
              SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
            FROM orders o
            JOIN customers c ON c.id = o.customer_id
            JOIN order_items oi ON oi.order_id = o.id
            JOIN products p ON p.id = oi.product_id
            WHERE o.org_id = ${orgId}
              AND o.order_date >= NOW() - INTERVAL '12 months'
            GROUP BY month, p.name, c.name
            ORDER BY month DESC
          `;
        });
        return rows;
      } finally {
        await sql.end();
      }
    });

    // ── Step 2: Compute summaries ──────────────────────────────────────────
    const computed = await step.do("compute-summaries", async () => {
      const byMonth: Record<string, number> = {};
      const byProduct: Record<string, number> = {};
      const byCustomer: Record<string, number> = {};

      for (const row of summary as any[]) {
        const rev = Number(row.revenue);
        byMonth[row.month] = (byMonth[row.month] ?? 0) + rev;
        byProduct[row.product] = (byProduct[row.product] ?? 0) + rev;
        byCustomer[row.customer] = (byCustomer[row.customer] ?? 0) + rev;
      }

      const totalRevenue = Object.values(byMonth).reduce((s, v) => s + v, 0);
      const topProduct = Object.entries(byProduct).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "N/A";
      const topCustomer = Object.entries(byCustomer).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "N/A";

      return { totalRevenue, topProduct, topCustomer, byMonth, byProduct, byCustomer };
    });

    // ── Step 3: Save report to Neon ────────────────────────────────────────
    await step.do("save-report", async () => {
      const sql = postgres(connStr, { max: 1, fetch_types: false });
      try {
        await sql.begin(async (tx) => {
          await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
          await tx`
            UPDATE reports SET
              status = 'awaiting_approval',
              current_step = 'awaiting_approval',
              total_revenue = ${computed.totalRevenue},
              top_product = ${computed.topProduct},
              top_customer = ${computed.topCustomer},
              summary = ${JSON.stringify(computed)}::jsonb
            WHERE id = ${reportId} AND org_id = ${orgId}
          `;
        });
      } finally {
        await sql.end();
      }
    });

    // ── Step 4: Wait for approval (up to 24 hours) ────────────────────────
    const approvalEvent = await step.waitForEvent<{ approverId: string }>("approval", {
      timeout: "24 hours",
    });

    // ── Step 5: Verify approver authority at publish time ─────────────────
    await step.do("publish-report", async () => {
      const sql = postgres(connStr, { max: 1, fetch_types: false });
      try {
        // If timed out, approvalEvent is null
        if (!approvalEvent) {
          await sql.begin(async (tx) => {
            await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
            await tx`UPDATE reports SET status = 'refused', error = 'Approval timed out after 24 hours', finished_at = NOW() WHERE id = ${reportId}`;
          });
          return;
        }

        const { approverId } = approvalEvent.payload;

        // Re-check authority at publish time
        const approver = await getUserById((this.env as any).DB, approverId);
        const starter = await getUserById((this.env as any).DB, userId);

        if (!approver || approver.tenant_id !== orgId || approver.role !== "admin" || approver.role === "removed") {
          await sql.begin(async (tx) => {
            await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
            await tx`UPDATE reports SET status = 'refused', error = 'Approver is no longer an admin of this company', finished_at = NOW() WHERE id = ${reportId}`;
          });
          return;
        }

        if (!starter || starter.tenant_id !== orgId || starter.role === "removed") {
          await sql.begin(async (tx) => {
            await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
            await tx`UPDATE reports SET status = 'refused', error = 'Report starter is no longer a member of this company', finished_at = NOW() WHERE id = ${reportId}`;
          });
          return;
        }

        await sql.begin(async (tx) => {
          await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
          await tx`
            UPDATE reports SET
              status = 'published',
              current_step = 'published',
              approved_by = ${approverId},
              finished_at = NOW()
            WHERE id = ${reportId} AND org_id = ${orgId}
          `;
        });
      } finally {
        await sql.end();
      }
    });
  }
}
