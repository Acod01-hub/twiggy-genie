import { checkPassword, issueToken } from "../../../../lib/auth";
import { pool } from "../../../../lib/db";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const { rows } = await pool.query("select id, password_hash from users where email=$1",
    [String(body?.email ?? "").toLowerCase()]);
  if (!rows[0] || !checkPassword(String(body?.password ?? ""), rows[0].password_hash))
    return Response.json({ error: "invalid email or password" }, { status: 401 });
  return Response.json({ token: await issueToken(rows[0].id) });
}
