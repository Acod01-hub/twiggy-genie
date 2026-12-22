import { createHash } from "node:crypto";
export type User = { id: string; diet: string; allergens: string[]; city: string; address: string; lat: number; lng: number; budget: number };
export type Dish = { veg_type: string; jain_friendly: boolean; allergens: string[] };
export const HIGH_VALUE = 2000;

export function violations(u: Pick<User, "diet" | "allergens">, d: Dish): string[] {
  const out = d.allergens.filter((a) => u.allergens.includes(a)).map((a) => `contains ${a}`);
  const ok = u.diet === "nonveg" || (u.diet === "eggetarian" && d.veg_type !== "nonveg")
    || (u.diet === "veg" && d.veg_type === "veg")
    || (u.diet === "jain" && d.veg_type === "veg" && d.jain_friendly);
  if (!ok) out.push(`not allowed for ${u.diet} diet`);
  return out;
}
// Opening hours are in IST and may cross midnight (18:00-02:00).
export function withinHours(hours: string, now = new Date()) {
  const t = new Date(now.getTime() + 330 * 60000).toISOString().slice(11, 16);
  const [from, to] = hours.split("-");
  return from < to ? t >= from && t < to : t >= from || t < to;
}
export const isOpen = (r: { is_open: boolean; open_hours: string }) =>
  r.is_open && (process.env.ENFORCE_HOURS !== "true" || withinHours(r.open_hours));

// prep time + straight-line distance at 20 km/h (3 min per km)
export function eta(prep: number, a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return Math.round(prep + 12742 * Math.asin(Math.sqrt(h)) * 3);
}
// Demo speed: the whole lifecycle takes 8 minutes.
export function status(placed: Date, cancelled: Date | null, now = new Date()) {
  if (cancelled) return "CANCELLED";
  const m = (now.getTime() - placed.getTime()) / 60000;
  return m < 1 ? "PLACED" : m < 2 ? "ACCEPTED" : m < 5 ? "PREPARING" : m < 8 ? "OUT_FOR_DELIVERY" : "DELIVERED";
}
export const cartHash = (items: { dish_id: string; qty: number; price: number }[], address: string) =>
  createHash("sha256").update(JSON.stringify([address, items.map((i) => [i.dish_id, i.qty, i.price]).sort()])).digest("hex");
