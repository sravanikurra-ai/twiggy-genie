import { getUser } from "../../../lib/auth";
import { placeOrder } from "../../../lib/orders";

export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });

  const body = await request.json().catch(() => null);
  return Response.json(
    await placeOrder(user, String(body?.confirmationId), body?.confirmHighValue)
  );
}