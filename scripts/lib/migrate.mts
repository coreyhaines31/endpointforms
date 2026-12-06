import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Sql } from "postgres";

export async function migrateDatabase(client: Sql, migrationsFolder: string) {
  const migrations = readMigrationFiles({ migrationsFolder });
  await client.begin(async (tx) => {
    await tx`SET LOCAL lock_timeout = '5s'`;
    await tx`SELECT pg_advisory_xact_lock(hashtext('endpointforms:migrations'))`;
    const [schema] = await tx`SELECT to_regnamespace('drizzle') IS NOT NULL AS present`;
    // Even IF NOT EXISTS requires database CREATE, so reuse provisioned storage.
    if (!schema.present) await tx`CREATE SCHEMA drizzle`;
    const [journal] = await tx`SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS present`;
    if (!journal.present) {
      await tx`CREATE TABLE drizzle.__drizzle_migrations (
        id serial PRIMARY KEY, hash text NOT NULL, created_at bigint
      )`;
    }
    const [latest] = await tx`SELECT created_at FROM drizzle.__drizzle_migrations ORDER BY created_at DESC LIMIT 1`;
    for (const migration of migrations) {
      if (latest && Number(latest.created_at) >= migration.folderMillis) continue;
      for (const statement of migration.sql) await tx.unsafe(statement);
      await tx`INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
        VALUES (${migration.hash}, ${migration.folderMillis})`;
    }
  });
}
