import { Pool } from 'pg';

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ??
    'postgresql://ggv_demo:ggv_demo@localhost:5432/ggv_demo',
});

export async function logAudit(
  actorName: string,
  actorEmail: string,
  actorRoles: string[],
  action: string,
  detail: string,
): Promise<void> {
  await pool.query(
    `INSERT INTO audit_logs (actor_name, actor_email, actor_roles, action, detail)
     VALUES ($1, $2, $3, $4, $5)`,
    [actorName, actorEmail, actorRoles, action, detail],
  );
}
