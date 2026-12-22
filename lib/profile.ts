import { z } from "zod";
import { pool } from "./db";

export const CITIES: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777], Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867], Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567],
};
export const ALLERGENS = ["dairy","gluten","soy","peanut","tree_nut","egg","shellfish"] as const;

// Unknown allergens are rejected: silently dropping one would be unsafe.
export const Profile = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.enum(ALLERGENS)).default([]),
  city: z.string().refine((c) => c in CITIES, "unsupported city"),
  budget: z.number().int().positive().default(500),
  address: z.string().min(3).optional(),
});

export async function createUser(
  p: z.infer<typeof Profile>, email: string | null = null, passwordHash: string | null = null,
) {
  const [lat, lng] = CITIES[p.city];
  const { rows } = await pool.query(
    `insert into users(email,password_hash,diet,allergens,city,address,lat,lng,budget)
     values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [email, passwordHash, p.diet, p.allergens, p.city,
     p.address ?? `City centre, ${p.city}`, lat, lng, p.budget]);
  return rows[0].id as string;
}
