import { getUser } from "../../../../../lib/auth";
import { getMenu } from "../../../../../lib/cart";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });

  const { id } = await params;
  return Response.json(await getMenu(user, id));
}