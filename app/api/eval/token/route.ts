import { createHash, randomBytes } from "node:crypto";
import { sql } from "../../../../lib/db";

const DIETS = ["veg", "jain", "eggetarian", "nonveg"];
const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];
const ALLERGENS = ["dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish"];

export async function POST(request: Request) {
  // 1. read what was sent
  const body = await request.json().catch(() => null);
  const { diet, allergens, city, budget } = body ?? {};

  // 2. check it
  if (
    !DIETS.includes(diet) ||
    !CITIES.includes(city) ||
    !Array.isArray(allergens) ||
    !allergens.every((a) => ALLERGENS.includes(a)) ||
    (budget !== undefined && !(Number.isInteger(budget) && budget > 0))
  ) {
    return Response.json({ error: "Invalid profile" }, { status: 400 });
  }

  // 3. make a secret ticket, and a fingerprint of it
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  // 4. save the new user and the fingerprint together
  await sql`
    with new_user as (
      insert into users (diet, allergens, city, budget)
      values (${diet}, ${allergens}, ${city}, ${budget ?? null})
      returning id
    )
    insert into tokens (token_hash, user_id, expires_at)
    select ${tokenHash}, id, now() + interval '30 days' from new_user
  `;

  return Response.json({ token });
}