import { sql } from "./db";
import { isSafe } from "./guardrails";
import type { Row } from "./types";

const CENTRES: Record<string, number[]> = {
  Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209], Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567],
};

// distance between two map points, in km
function km(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = Math.PI / 180;
  const x = (lng2 - lng1) * rad * Math.cos(((lat1 + lat2) / 2) * rad);
  const y = (lat2 - lat1) * rad;
  return Math.sqrt(x * x + y * y) * 6371;
}

export type Filters = {
  cuisine?: string; veg?: boolean; maxPrice?: number;
  minRating?: number; maxEta?: number;
  query?: string; // words of a dish, like "chicken biryani" or "dessert"
};

// "chicken biryanis" -> ["chicken", "biryani"]: plural s is dropped
function words(text: string) {
  return text.toLowerCase().split(/[^a-z]+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
}

export async function searchRestaurants(user: Row, f: Filters) {
  const places = await sql`
    select id, name, cuisine, rating, lat, lng from restaurants
    where city = ${user.city} and is_open
  `;
  const dishes = await sql`
    select d.* from dishes d join restaurants r on r.id = d.restaurant_id
    where r.city = ${user.city} and r.is_open
  `;
  const [lat, lng] = user.lat != null ? [user.lat, user.lng] : CENTRES[user.city];

  const wanted = words(f.query ?? "");

  const results = [];
  for (const p of places) {
    if (f.cuisine && p.cuisine.toLowerCase() !== f.cuisine.toLowerCase()) continue;
    if (f.minRating && p.rating < f.minRating) continue;

    const good = dishes.filter((d) =>
      d.restaurant_id === p.id &&
      isSafe(d, user) &&
      (!f.veg || d.veg_type === "veg") &&
      (!f.maxPrice || d.price <= f.maxPrice) &&
      // every word of the query must appear in the dish name or the restaurant's cuisine
      wanted.every((w) => `${d.name} ${p.cuisine}`.toLowerCase().includes(w))
    );
    if (good.length === 0) continue;

    // cooking time + travel time (about 2.4 minutes per km)
    const prep = Math.min(...good.map((d) => d.prep_minutes));
    const eta = Math.round(prep + km(lat, lng, p.lat, p.lng) * 2.4);
    if (f.maxEta && eta > f.maxEta) continue;

    // when searching for a dish, show the best matches so the dish id can be used right away
    const matches = wanted.length
      ? [...good].sort((a, b) => a.price - b.price).slice(0, 3).map((d) => ({ id: d.id, name: d.name, price: d.price }))
      : undefined;

    results.push({ id: p.id, name: p.name, cuisine: p.cuisine, rating: p.rating, eta, dishes: matches });
  }
  return results.sort((a, b) => a.eta - b.eta);
}