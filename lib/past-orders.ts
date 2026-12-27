// What we remember about one finished order.
export type PastOrder = {
  placedAt: string;
  restaurantId: string;
  restaurantName: string;
  total: number;
  items: { id: string; name: string; price: number; quantity: number }[];
};

// One line of plain text, so a name can never start a new instruction line.
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

// Turns the user's last orders into text for Genie's instructions.
// Dish ids are included, so Genie can add the same dishes again.
export function describePastOrders(orders: PastOrder[]): string {
  return orders
    .filter((order) => Array.isArray(order.items) && order.items.length > 0)
    .map((order, i) => {
      const date = new Date(order.placedAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      });
      const items = order.items
        .map((item) => `${item.quantity} x ${oneLine(String(item.name))} (${oneLine(String(item.id))})`)
        .join(", ");
      return `${i + 1}. ${date}, ${oneLine(order.restaurantName)} (${order.restaurantId}): ${items}. Total ₹${order.total}`;
    })
    .join("\n");
}