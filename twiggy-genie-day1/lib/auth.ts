import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { pool } from "./db";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}
export function checkPassword(password: string, stored: string) {
  const [salt] = stored.split(":");
  return timingSafeEqual(Buffer.from(hashPassword(password, salt)), Buffer.from(stored));
}
export async function issueToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await pool.query(
    "insert into tokens values($1,$2, now() + interval '60 days')", [sha(token), userId]);
  return token;
}
/** Every API and MCP call gets the user from here, never from tool arguments. */
export async function userFromRequest(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const { rows } = await pool.query(
    `select u.id, u.diet, u.allergens, u.city, u.address, u.lat, u.lng, u.budget
     from tokens t join users u on u.id = t.user_id
     where t.token_hash = $1 and t.expires_at > now()`, [sha(token)]);
  return rows[0] ?? null;
}
