import { sql } from "../../../../lib/db";
import { hashPassword } from "../../../../lib/password";
import { issueToken } from "../../../../lib/session";
import { checkProfile } from "../../../../lib/profile";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  const problem = checkProfile(body);
  if (problem) return Response.json({ error: problem }, { status: 400 });

  const email = String(body.email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return Response.json({ error: "Enter a valid email" }, { status: 400 });
  if (typeof body.password !== "string" || body.password.length < 8)
    return Response.json({ error: "Password needs 8 or more letters" }, { status: 400 });

  const passwordHash = await hashPassword(body.password);

  // "on conflict do nothing": if the email exists, nothing is inserted
  const rows = await sql`
    insert into users (email, password_hash, diet, allergens, city, address, budget)
    values (${email}, ${passwordHash}, ${body.diet}, ${body.allergens}, ${body.city},
            ${body.address ?? null}, ${body.budget ?? null})
    on conflict (email) do nothing
    returning id
  `;
  if (rows.length === 0)
    return Response.json({ error: "That email is already registered" }, { status: 409 });

  return Response.json({ token: await issueToken(rows[0].id) });
}