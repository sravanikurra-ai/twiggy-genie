// Words that describe the person or the meal, not a dish. They are ignored in a dish search,
// because diet and allergies are already handled by the user's profile and the search filters.
const IGNORED = new Set([
  "food", "foods", "meal", "lunch", "dinner", "breakfast", "snack", "khana", "khane",
  "veg", "vegetarian", "nonveg", "jain", "gluten", "free", "spicy", "mild", "light",
  "please", "want", "order", "some", "something", "the", "for", "and", "with", "any", "get",
  "mujhe", "kuch", "chahiye", "karo", "dedo", "bhej", "ka", "ki", "ke", "mein", "se", "ek",
]);

// "Chicken biryanis, please" -> ["chicken", "biryani"]
// A plural "s" is dropped so "biryanis" matches "biryani".
export function dishWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word && !IGNORED.has(word))
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word));
}