import { sql } from "../../../../lib/db";
import { checkPassword } from "../../../../lib/password";
import { issueToken } from "../../../../lib/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");

  const [user] = await sql`select id, password_hash from users where email = ${email}`;
  const ok = user?.password_hash && (await checkPassword(password, user.password_hash));

  // same message for "no such email" and "wrong password"
  if (!ok) return Response.json({ error: "Wrong email or password" }, { status: 401 });
  return Response.json({ token: await issueToken(user.id) });
}