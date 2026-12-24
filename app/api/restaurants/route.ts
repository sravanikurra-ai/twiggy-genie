import { getUser } from "../../../lib/auth";
import { searchRestaurants } from "../../../lib/search";

export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });

  const q = new URL(request.url).searchParams;
  const num = (name: string) => Number(q.get(name)) || undefined;

  return Response.json(await searchRestaurants(user, {
    cuisine: q.get("cuisine") ?? undefined,
    veg: q.get("veg") === "true",
    maxPrice: num("maxPrice"),
    minRating: num("minRating"),
    maxEta: num("maxEta"),
    query: q.get("query") ?? undefined,
  }));
}