import { getUser } from "../../../../lib/auth";
import { trackOrder, cancelOrder } from "../../../../lib/orders";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Ctx) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });
  return Response.json(await trackOrder(user, (await params).id));
}

export async function DELETE(request: Request, { params }: Ctx) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });
  return Response.json(await cancelOrder(user, (await params).id));
}