export const DIETS = ["veg", "jain", "eggetarian", "nonveg"];
export const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];
export const ALLERGENS = ["dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish"];

// returns an error message, or null when everything is fine
export function checkProfile(p: any): string | null {
  if (!p || typeof p !== "object") return "Send a JSON body";
  if (!DIETS.includes(p.diet)) return "diet must be veg, jain, eggetarian or nonveg";
  if (!CITIES.includes(p.city)) return "city is not supported";
  if (!Array.isArray(p.allergens) || !p.allergens.every((a: any) => ALLERGENS.includes(a)))
    return "allergens must be a list of known allergens";
  if (p.budget != null && !(Number.isInteger(p.budget) && p.budget > 0))
    return "budget must be a whole number above 0";
  if (p.address != null && (typeof p.address !== "string" || p.address.length > 200))
    return "address must be text under 200 letters";
  return null;
}