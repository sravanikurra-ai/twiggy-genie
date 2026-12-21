import { getUser } from "../../../lib/auth";
import { addToCart, viewCart } from "../../../lib/cart";

export async function GET(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });
  return Response.json(await viewCart(user));
}

export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });

  const body = await request.json().catch(() => null);
  return Response.json(await addToCart(user, String(body?.dishId), body?.quantity));
}