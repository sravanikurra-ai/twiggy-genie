import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);

// restaurants first, because dishes point to them
for (const table of ["restaurants", "dishes"]) {
  const json = await readFile(`data/${table}.json`, "utf8");
  // Postgres matches JSON keys to column names and inserts all rows at once
  await sql.query(
    `insert into ${table}
     select * from json_populate_recordset(null::${table}, $1)
     on conflict (id) do nothing`,
    [json]
  );
  const [{ count }] = await sql.query(`select count(*) from ${table}`);
  console.log(table, count);
}
