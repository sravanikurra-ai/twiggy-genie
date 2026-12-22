import { sql } from "../../../lib/db";
import { getUser } from "../../../lib/auth";
import { checkProfile } from "../../../lib/profile";

// only these fields are ever sent back (never the password)
const show = (u: Record<string, unknown>) => ({
  email: u.email, diet: u.diet, allergens: u.allergens,
  city: u.city, address: u.address, budget: u.budget,
});

export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });
  return Response.json(show(user));
}

export async function PUT(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const problem = checkProfile(body);
  if (problem) return Response.json({ error: problem }, { status: 400 });

  const [saved] = await sql`
    update users set diet = ${body.diet}, allergens = ${body.allergens}, city = ${body.city},
      address = ${body.address ?? null}, budget = ${body.budget ?? null}
    where id = ${user.id} returning *
  `;
  return Response.json(show(saved));
}