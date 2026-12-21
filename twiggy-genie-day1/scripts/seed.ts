import { readFileSync } from "node:fs";
import { pool } from "../lib/db";

const read = (f: string) => readFileSync(f, "utf8");

async function main() {
  await pool.query(read("db/schema.sql"));
  for (const table of ["restaurants", "dishes"]) {
    const res = await pool.query(
      `insert into ${table} select * from json_populate_recordset(null::${table}, $1)
       on conflict (id) do nothing`, [read(`data/${table}.json`)]);
    console.log(table, res.rowCount);
  }
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
