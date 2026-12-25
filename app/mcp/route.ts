import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import type { Row } from "../../lib/types";
import { getUser } from "../../lib/auth";
import { searchRestaurants } from "../../lib/search";
import { getMenu, addToCart, viewCart } from "../../lib/cart";
import { previewOrder, placeOrder, trackOrder, cancelOrder } from "../../lib/orders";

// shapes of the answers
const item = z.object({ id: z.string(), name: z.string(), price: z.number(), quantity: z.number() });
const cartShape = { items: z.array(item), total: z.number() };

// turn a helper result into an MCP answer
function reply(result: Record<string, unknown>) {
  const text = JSON.stringify(result);
  if (result.error) return { isError: true, content: [{ type: "text" as const, text }] };
  return { structuredContent: result, content: [{ type: "text" as const, text }] };
}

function buildServer(user: Row) {
  const server = new McpServer({ name: "twiggy", version: "1.0.0" });

  server.registerTool("search_restaurants", {
    description: "Find open restaurants in the user's city with food safe for the user.",
    inputSchema: {
      cuisine: z.string().optional(), veg: z.boolean().optional(),
      maxPrice: z.number().optional(), minRating: z.number().optional(), maxEta: z.number().optional(),
      query: z.string().optional().describe("English dish name words only, for example chicken biryani or dessert. Do not put diet, allergy or filler words here (veg, jain, food, khana): diet and allergies are handled automatically. Matching dishes are listed with their ids."),
    },
    outputSchema: {
      restaurants: z.array(z.object({
        id: z.string(), name: z.string(), cuisine: z.string(), rating: z.number(), eta: z.number(),
        dishes: z.array(z.object({ id: z.string(), name: z.string(), price: z.number() })).optional(),
      })),
    },
  }, async (filters) => reply({ restaurants: await searchRestaurants(user, filters) }));

  server.registerTool("get_menu", {
    description: "Dishes of one restaurant that are safe for the user.",
    inputSchema: { restaurantId: z.string() },
    outputSchema: {
      id: z.string(), name: z.string(), is_open: z.boolean(),
      dishes: z.array(z.object({
        id: z.string(), name: z.string(), price: z.number(), veg_type: z.string(),
        spice_level: z.number(), allergens: z.array(z.string()),
        prep_minutes: z.number(), rating: z.number(),
      })),
    },
  }, async ({ restaurantId }) => reply(await getMenu(user, restaurantId)));

  server.registerTool("add_to_cart", {
    description:
      "Add a quantity of a dish to the cart (it is added on top of what is already there). Set replace to true to set the exact quantity instead, for example to change 1 into 2. Quantity 0 removes the dish.",
    inputSchema: {
      dishId: z.string(),
      quantity: z.number().int().min(0).max(50),
      replace: z.boolean().optional(),
    },
    outputSchema: cartShape,
  }, async ({ dishId, quantity, replace }) =>
    reply(await addToCart(user, dishId, quantity, replace === true)));

  server.registerTool("view_cart", {
    description: "Show the cart and total in rupees.",
    inputSchema: {},
    outputSchema: cartShape,
  }, async () => reply(await viewCart(user)));

  server.registerTool("preview_order", {
    description: "Show the bill and get a confirmationId. Show it to the user and wait for yes.",
    inputSchema: {},
    outputSchema: {
      confirmationId: z.string(), items: z.array(item), total: z.number(),
      needsSecondConfirm: z.boolean(), overBudget: z.boolean(),
    },
  }, async () => reply(await previewOrder(user)));

  server.registerTool("place_order", {
    description: "Place the order only after the user says yes. Set confirmHighValue only if the user agreed again to a total above 2000.",
    inputSchema: { confirmationId: z.string(), confirmHighValue: z.boolean().optional() },
    outputSchema: { orderId: z.string(), status: z.string() },
  }, async ({ confirmationId, confirmHighValue }) =>
    reply(await placeOrder(user, confirmationId, confirmHighValue === true)));

  server.registerTool("track_order", {
    description: "Current status of an order.",
    inputSchema: { orderId: z.string() },
    outputSchema: { orderId: z.string(), status: z.string(), items: z.array(item), total: z.number() },
  }, async ({ orderId }) => reply(await trackOrder(user, orderId)));

  server.registerTool("cancel_order", {
    description: "Cancel an order within 2 minutes of placing it.",
    inputSchema: { orderId: z.string() },
    outputSchema: { orderId: z.string(), status: z.string() },
  }, async ({ orderId }) => reply(await cancelOrder(user, orderId)));

  return server;
}

async function handle(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });

  // a fresh server for every request, so nothing is shared between users
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await buildServer(user).connect(transport);
  return transport.handleRequest(request);
}

export async function POST(request: Request) {
  return handle(request);
}

// we keep no sessions, so there is nothing to GET or DELETE
export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
export const DELETE = GET;