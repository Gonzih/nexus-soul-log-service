import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type postgres from "postgres";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA = "soullog";

export async function runMigrations(sql: postgres.Sql): Promise<void> {
  const migrationsDir = path.join(__dirname, "..", "migrations");
  if (!fs.existsSync(migrationsDir)) return;

  await sql.unsafe(
    `CREATE TABLE IF NOT EXISTS ${SCHEMA}._migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
  );

  const applied = await sql<{ version: number }[]>`
    SELECT version FROM ${sql(SCHEMA)}._migrations ORDER BY version
  `;
  const appliedSet = new Set(applied.map((r) => r.version));

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const version = parseInt(file.split("_")[0], 10);
    if (isNaN(version) || appliedSet.has(version)) continue;

    const sqlText = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    await sql.begin(async (tx) => {
      await tx.unsafe(sqlText);
      await tx.unsafe(`INSERT INTO ${SCHEMA}._migrations (version, name) VALUES ($1, $2)`, [version, file]);
    });
    console.log(`[migrate] Applied ${SCHEMA}/${file}`);
  }
}
