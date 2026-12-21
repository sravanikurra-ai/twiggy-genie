import { createHash } from "node:crypto";
import { sql } from "./db";

export async function getUser(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return null;

  const hash = createHash("sha256").update(header.slice(7)).digest("hex");
  const rows = await sql`
    select u.* from tokens t join users u on u.id = t.user_id
    where t.token_hash = ${hash} and t.expires_at > now()
  `;
  return rows[0] ?? null;
}