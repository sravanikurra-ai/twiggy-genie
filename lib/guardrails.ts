import type { Row } from "./types";

export function isSafe(dish: Row, user: Row) {
  if (dish.allergens.some((a: string) => user.allergens.includes(a))) return false;
  if (user.diet === "veg") return dish.veg_type === "veg";
  if (user.diet === "jain") return dish.veg_type === "veg" && dish.jain_friendly;
  if (user.diet === "eggetarian") return dish.veg_type !== "nonveg";
  return user.diet === "nonveg";
}