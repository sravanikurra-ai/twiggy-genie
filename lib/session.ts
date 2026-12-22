import { createHash, randomBytes } from "node:crypto";
import { sql } from "./db";

// make a ticket for a user; we keep only its fingerprint
export async function issueToken(userId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await sql`
    insert into tokens (token_hash, user_id, expires_at)
    values (${tokenHash}, ${userId}, now() + interval '30 days')
  `;
  return token;
}