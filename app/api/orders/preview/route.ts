import { getUser } from "../../../../lib/auth";
import { previewOrder } from "../../../../lib/orders";

export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });
  return Response.json(await previewOrder(user));
}