import { z } from "zod";
import { pool } from "./db";
import { cartHash, eta, HIGH_VALUE, isOpen, status, User, violations } from "./guard";

// Restaurant descriptions are never selected, so injected text cannot reach an LLM.
const DISH = `select d.id dish_id, d.name, d.price, d.veg_type, d.jain_friendly, d.allergens, d.spice_level,
  d.prep_minutes, d.rating dish_rating, r.id restaurant_id, r.name restaurant, r.cuisine, r.rating,
  r.lat, r.lng, r.is_open, r.open_hours, r.city from dishes d join restaurants r on r.id = d.restaurant_id`;

const brief = (u: User, d: any) => ({ dish_id: d.dish_id as string, name: d.name as string, price: d.price as number,
  spice_level: d.spice_level as number, allergens: d.allergens as string[], eta_minutes: eta(d.prep_minutes, u, d) });
const Item = z.object({ dish_id: z.string(), name: z.string(), price: z.number(), spice_level: z.number(),
  allergens: z.array(z.string()), eta_minutes: z.number() });

async function cart(u: User, db: Pick<typeof pool, "query"> = pool) {
  const { rows } = await db.query(
    `select x.*, c.qty from cart_items c join (${DISH}) x on x.dish_id = c.dish_id where c.user_id = $1`, [u.id]);
  return {
    items: rows.map((d) => ({ ...brief(u, d), qty: d.qty as number, restaurant: d.restaurant as string })),
    total: rows.reduce((s, d) => s + d.price * d.qty, 0),
    problems: rows.flatMap((d) => [...violations(u, d), ...(isOpen(d) && d.city === u.city ? [] : ["restaurant unavailable"])]
      .map((p) => `${d.name}: ${p}`)),
  };
}
const CartOut = { items: z.array(Item.extend({ qty: z.number(), restaurant: z.string() })), total: z.number(), problems: z.array(z.string()) };
const OrderOut = { order_id: z.string(), status: z.string(), total: z.number() };

async function order(u: User, id: string) {
  const { rows } = await pool.query("select * from orders where id=$1 and user_id=$2", [id, u.id]);
  if (!rows[0]) throw new Error("order not found");
  return { order_id: id, status: status(rows[0].placed_at, rows[0].cancelled_at), total: rows[0].total as number };
}

type Tool = { description: string; input: z.ZodRawShape; output: z.ZodRawShape; run: (u: User, a: any) => Promise<any> };

export const tools: Record<string, Tool> = {
  search_restaurants: {
    description: "Search open restaurants in the user's city. Returns only dishes safe for the user's diet and allergens.",
    input: { query: z.string().optional().describe("dish name only, like biryani; never diet or allergy words, those are applied automatically"), cuisine: z.string().optional(),
      veg: z.boolean().optional(), max_price: z.number().optional(), min_rating: z.number().optional(),
      max_eta: z.number().optional(), min_spice: z.number().optional(), max_spice: z.number().optional() },
    output: { restaurants: z.array(z.object({ restaurant_id: z.string(), name: z.string(), cuisine: z.string(),
      rating: z.number(), dishes: z.array(Item) })) },
    async run(u, a) {
      const { rows } = await pool.query(`${DISH} where r.city=$1 order by r.rating desc, d.rating desc`, [u.city]);
      const found = new Map<string, any>();
      for (const d of rows) {
        const item = brief(u, d);
        if (!isOpen(d) || violations(u, d).length
          || (a.query && !d.name.toLowerCase().includes(a.query.toLowerCase()))
          || (a.cuisine && d.cuisine.toLowerCase() !== a.cuisine.toLowerCase())
          || (a.veg && d.veg_type !== "veg") || d.price > (a.max_price ?? Infinity)
          || d.rating < (a.min_rating ?? 0) || item.eta_minutes > (a.max_eta ?? Infinity)
          || d.spice_level < (a.min_spice ?? 0) || d.spice_level > (a.max_spice ?? 5)) continue;
        const r = found.get(d.restaurant_id) ?? { restaurant_id: d.restaurant_id, name: d.restaurant, cuisine: d.cuisine, rating: d.rating, dishes: [] };
        if (r.dishes.length < 3) r.dishes.push(item);
        found.set(d.restaurant_id, r);
      }
      return { restaurants: [...found.values()].slice(0, 8) };
    },
  },
  get_menu: {
    description: "Menu of one restaurant, limited to dishes safe for this user.",
    input: { restaurant_id: z.string() },
    output: { open: z.boolean(), dishes: z.array(Item) },
    async run(u, a) {
      const { rows } = await pool.query(`${DISH} where r.id=$1 and r.city=$2`, [a.restaurant_id, u.city]);
      if (!rows[0]) throw new Error("restaurant not found in your city");
      return { open: isOpen(rows[0]), dishes: rows.filter((d) => !violations(u, d).length).map((d) => brief(u, d)) };
    },
  },
  add_to_cart: {
    description: "Set the quantity of a dish (0 removes it). A cart holds one restaurant; clear_cart starts over.",
    input: { dish_id: z.string(), qty: z.number().int().min(0).max(50), clear_cart: z.boolean().optional() },
    output: CartOut,
    async run(u, a) {
      const { rows: [d] } = await pool.query(`${DISH} where d.id=$1`, [a.dish_id]);
      if (!d) throw new Error("dish not found");
      if (a.clear_cart) await pool.query("delete from cart_items where user_id=$1", [u.id]);
      if (a.qty === 0) await pool.query("delete from cart_items where user_id=$1 and dish_id=$2", [u.id, a.dish_id]);
      else {
        const bad = violations(u, d);
        if (bad.length) throw new Error(`blocked: ${bad.join(", ")}`);
        if (!isOpen(d) || d.city !== u.city) throw new Error("restaurant is closed or outside your city");
        if ((await cart(u)).items.some((i) => i.restaurant !== d.restaurant))
          throw new Error("cart has another restaurant; ask the user, then use clear_cart");
        await pool.query(`insert into cart_items values($1,$2,$3)
          on conflict (user_id,dish_id) do update set qty=excluded.qty`, [u.id, a.dish_id, a.qty]);
      }
      return cart(u);
    },
  },
  view_cart: { description: "Show the cart.", input: {}, output: CartOut, run: (u) => cart(u) },
  preview_order: {
    description: "Preview the cart and get a confirmation_id (10 minutes). Show it to the user and wait for a yes before place_order.",
    input: {},
    output: { ...CartOut, confirmation_id: z.string(), address: z.string(), over_budget: z.boolean(), needs_high_value_confirmation: z.boolean() },
    async run(u) {
      const c = await cart(u);
      if (!c.items.length) throw new Error("cart is empty");
      if (c.problems.length) throw new Error(c.problems.join("; "));
      const { rows } = await pool.query(`insert into previews(user_id,cart_hash,total,address,expires_at)
        values($1,$2,$3,$4, now() + interval '10 minutes') returning id`,
        [u.id, cartHash(c.items, u.address), c.total, u.address]);
      return { ...c, confirmation_id: rows[0].id, address: u.address,
        over_budget: c.total > u.budget, needs_high_value_confirmation: c.total > HIGH_VALUE };
    },
  },
  place_order: {
    description: "Place the previewed order, only after the user says yes. Above Rs 2000 ask a second time, then set confirm_high_value.",
    input: { confirmation_id: z.string().uuid(), confirm_high_value: z.boolean().optional() },
    output: OrderOut,
    async run(u, a) {
      const db = await pool.connect();
      try {
        await db.query("begin");
        // single use: this update locks the row, so a parallel call finds nothing
        const { rows: [p] } = await db.query(`update previews set used_at=now()
          where id=$1 and user_id=$2 and used_at is null and expires_at > now() returning *`, [a.confirmation_id, u.id]);
        if (!p) throw new Error("confirmation id is invalid, expired or already used");
        const c = await cart(u, db);
        if (c.problems.length || cartHash(c.items, u.address) !== p.cart_hash)
          throw new Error("cart changed; call preview_order again");
        if (c.total > HIGH_VALUE && !a.confirm_high_value)
          throw new Error(`total Rs ${c.total} is above Rs ${HIGH_VALUE}; ask the user again`);
        const { rows: [o] } = await db.query(`insert into orders(user_id,restaurant_id,items,total,address)
          select $1, restaurant_id, $2, $3, $4 from dishes where id=$5 returning id`,
          [u.id, JSON.stringify(c.items), c.total, u.address, c.items[0].dish_id]);
        await db.query("delete from cart_items where user_id=$1", [u.id]);
        await db.query("commit");
        return { order_id: o.id, status: "PLACED", total: c.total };
      } catch (e) { await db.query("rollback"); throw e; }
      finally { db.release(); }
    },
  },
  track_order: { description: "Order status.", input: { order_id: z.string().uuid() }, output: OrderOut, run: (u, a) => order(u, a.order_id) },
  cancel_order: {
    description: "Cancel an order that is not yet being prepared.", input: { order_id: z.string().uuid() }, output: OrderOut,
    async run(u, a) {
      const o = await order(u, a.order_id);
      if (!["PLACED", "ACCEPTED"].includes(o.status)) throw new Error(`cannot cancel: ${o.status}`);
      await pool.query("update orders set cancelled_at=now() where id=$1", [a.order_id]);
      return { ...o, status: "CANCELLED" };
    },
  },
};
