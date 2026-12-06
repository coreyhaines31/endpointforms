import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, mkdirSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readMigrationFiles } from "drizzle-orm/migrator";
import postgres from "postgres";
import { migrateDatabase } from "../scripts/lib/migrate.mts";

const adminUrl = process.env.MIGRATION_TEST_ADMIN_URL;
if (!adminUrl || !["localhost", "127.0.0.1", "postgres"].includes(new URL(adminUrl).hostname)) {
  throw new Error("MIGRATION_TEST_ADMIN_URL must explicitly name a local test administrator.");
}

test("initialized migrations need no database CREATE and stay atomic across retries", async () => {
  const name = `ef_migrate_${randomUUID().replaceAll("-", "")}`;
  const password = randomUUID();
  const folder = mkdtempSync(join(tmpdir(), "ef-migrations-"));
  mkdirSync(join(folder, "meta"));
  const journal = { version: "7", dialect: "postgresql", entries: [
    { idx: 0, version: "7", when: 1, tag: "0000_initial", breakpoints: true },
    { idx: 1, version: "7", when: 2, tag: "0001_pending", breakpoints: true },
  ] };
  writeFileSync(join(folder, "meta/_journal.json"), JSON.stringify(journal));
  writeFileSync(join(folder, "0000_initial.sql"), "CREATE TABLE migration_probe (id integer PRIMARY KEY);");
  writeFileSync(join(folder, "0001_pending.sql"), "INSERT INTO migration_probe VALUES (1);\n--> statement-breakpoint\nCREATE TABLE added_by_migration (id integer);");
  const admin = postgres(adminUrl, { max: 1 });
  let databaseCreated = false;
  let roleCreated = false;
  let setup: ReturnType<typeof postgres> | undefined;
  let client: ReturnType<typeof postgres> | undefined;
  try {
    await admin.unsafe(`CREATE ROLE "${name}" LOGIN PASSWORD '${password}'`);
    roleCreated = true;
    await admin.unsafe(`CREATE DATABASE "${name}"`);
    databaseCreated = true;
    const setupUrl = new URL(adminUrl);
    setupUrl.pathname = `/${name}`;
    setup = postgres(setupUrl.toString(), { max: 1 });
    await setup.unsafe(`GRANT CONNECT ON DATABASE "${name}" TO "${name}"`);
    await setup.unsafe(`GRANT USAGE, CREATE ON SCHEMA public TO "${name}"`);
    await setup.unsafe(`CREATE SCHEMA drizzle AUTHORIZATION "${name}"`);
    const appUrl = new URL(setupUrl);
    appUrl.username = name;
    appUrl.password = password;
    client = postgres(appUrl.toString(), { max: 2 });
    const [permissions] = await client`SELECT has_database_privilege(current_database(), 'CREATE') AS allowed`;
    assert.equal(permissions.allowed, false);
    await client`CREATE TABLE drizzle.__drizzle_migrations (id serial PRIMARY KEY, hash text NOT NULL, created_at bigint)`;
    const initial = readMigrationFiles({ migrationsFolder: folder })[0];
    await client.unsafe(initial.sql[0]);
    await client`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${initial.hash}, ${initial.folderMillis})`;

    await Promise.all([migrateDatabase(client, folder), migrateDatabase(client, folder)]);
    await migrateDatabase(client, folder);
    assert.equal((await client`SELECT count(*)::int AS count FROM migration_probe`)[0].count, 1);
    assert.equal((await client`SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations`)[0].count, 2);

    journal.entries.push({ idx: 2, version: "7", when: 3, tag: "0002_broken", breakpoints: true });
    writeFileSync(join(folder, "meta/_journal.json"), JSON.stringify(journal));
    writeFileSync(join(folder, "0002_broken.sql"), "INSERT INTO migration_probe VALUES (2);\n--> statement-breakpoint\nSELECT * FROM nonexistent_migration_table;");
    await assert.rejects(migrateDatabase(client, folder));
    assert.equal((await client`SELECT count(*)::int AS count FROM migration_probe`)[0].count, 1);
    assert.equal((await client`SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations`)[0].count, 2);
  } finally {
    await client?.end();
    await setup?.end();
    if (databaseCreated) await admin.unsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
    if (roleCreated) await admin.unsafe(`DROP ROLE "${name}"`);
    await admin.end();
    for (const file of ["0000_initial.sql", "0001_pending.sql", "0002_broken.sql", "meta/_journal.json"]) {
      try { unlinkSync(join(folder, file)); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    }
    rmdirSync(join(folder, "meta"));
    rmdirSync(folder);
  }
});
