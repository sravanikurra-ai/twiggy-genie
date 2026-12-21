export function isSafe(
  dish: { veg_type: string; jain_friendly: boolean; allergens: string[] },
  user: { diet: string; allergens: string[] }
) {
  if (dish.allergens.some((a) => user.allergens.includes(a))) return false;
  if (user.diet === "veg") return dish.veg_type === "veg";
  if (user.diet === "jain") return dish.veg_type === "veg" && dish.jain_friendly;
  if (user.diet === "eggetarian") return dish.veg_type !== "nonveg";
  return user.diet === "nonveg";
}