/**
 * Self-serve deletion of a workspace.
 *
 * Against a real Postgres, as the application role, with row-level security
 * on — the same footing the app runs on — because the two things worth proving
 * are only provable there:
 *
 *   1. **Cascades.** Every workspace-scoped table is filled, including the
 *      three whose foreign key to `form_schemas` is `ON DELETE RESTRICT`, and
 *      after the delete every one of them is empty for that workspace. The
 *      table list comes from `workspaceScopedTableNames`, so a table added to
 *      the schema later is covered without anyone editing this file.
 *   2. **Authorization.** Only an owner deletes a workspace.
 *
 * Each "nothing was deleted" assertion has a positive control beside it: the
 * same rows are counted before, and a neighbouring workspace's rows are
 * counted after, so an empty result cannot pass for a fixture that wrote
 * nothing.
 *
 *   docker compose up -d && npm run db:migrate && npm run test:deletion:db
 */

import { eq, inArray, sql } from "drizzle-orm";

import { sqlClient, unsafeDb } from "../src/db/client.ts";
import { describeDatabase } from "../src/db/env.ts";
import { newEndpointPublicId, newId, newSubmissionPublicId } from "../src/db/ids.ts";
import {
  endpoints,
  memberships,
  users,
  workspaces,
  workspaceScopedTableNames,
} from "../src/db/schema.ts";
import { deleteWorkspace } from "../src/lib/workspaces/delete.ts";

let pass = 0;
let fail = 0;

const t = (name: string, got: unknown, want: unknown) => {
  const isOk = JSON.stringify(got) === JSON.stringify(want);
  if (isOk) pass++;
  else fail++;
  console.log(`  ${isOk ? "PASS" : "FAIL"}  ${name}`);
  if (!isOk) console.log(`        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`);
};

const PREFIX = "deletion-test-";
const EMAIL_DOMAIN = "@deletion.test.invalid";

async function cleanup() {
  await unsafeDb.execute(sql`delete from workspaces where slug like ${`${PREFIX}%`}`);
  await unsafeDb.execute(sql`delete from users where email like ${`%${EMAIL_DOMAIN}`}`);
  await unsafeDb.execute(sql`delete from email_codes where email like ${`%${EMAIL_DOMAIN}`}`);
}

async function user(name: string): Promise<string> {
  const id = newId();
  await unsafeDb.insert(users).values({ id, email: `${name}${EMAIL_DOMAIN}` });
  return id;
}

async function workspace(name: string, members: [string, "owner" | "member"][]): Promise<string> {
  const id = newId();
  await unsafeDb.insert(workspaces).values({ id, slug: `${PREFIX}${name}`, name: `${PREFIX}${name}` });
  for (const [userId, role] of members) {
    await unsafeDb.insert(memberships).values({ id: newId(), workspaceId: id, userId, role });
  }
  return id;
}

/** One row in every workspace-scoped table, wired together the way the app wires them. */
async function fill(workspaceId: string, createdByUserId: string) {
  const endpointId = newId();
  const schemaId = newId();
  const submissionId = newId();
  const destinationId = newId();
  const testId = newId();
  const variantId = newId();
  const raw = (query: ReturnType<typeof sql>) => unsafeDb.execute(query);

  await unsafeDb.insert(endpoints).values({ id: endpointId, workspaceId, publicId: newEndpointPublicId(), name: "Quote form" });
  await raw(sql`insert into form_schemas (id, workspace_id, endpoint_id, version, fields, source, created_by_user_id)
    values (${schemaId}, ${workspaceId}, ${endpointId}, 1, '{"fields":[]}', 'builder', ${createdByUserId})`);
  await raw(sql`update endpoints set active_schema_version_id = ${schemaId} where id = ${endpointId}`);
  // The three tables whose foreign key to form_schemas is RESTRICT.
  await raw(sql`insert into submissions (id, workspace_id, endpoint_id, public_id, schema_version_id, spam_reviewed_by_user_id)
    values (${submissionId}, ${workspaceId}, ${endpointId}, ${newSubmissionPublicId()}, ${schemaId}, ${createdByUserId})`);
  await raw(sql`insert into submission_partials (id, workspace_id, endpoint_id, public_id, partial_key, schema_version_id)
    values (${newId()}, ${workspaceId}, ${endpointId}, ${`prt_${newId()}`}, ${`key_${newId()}`}, ${schemaId})`);
  await raw(sql`insert into split_tests (id, workspace_id, endpoint_id, public_id, name)
    values (${testId}, ${workspaceId}, ${endpointId}, ${`tst_${newId()}`}, 'Short form')`);
  await raw(sql`insert into split_test_variants (id, workspace_id, test_id, schema_version_id, name, is_control)
    values (${variantId}, ${workspaceId}, ${testId}, ${schemaId}, 'A', true)`);
  await raw(sql`insert into split_test_exposures (id, workspace_id, test_id, variant_id, day)
    values (${newId()}, ${workspaceId}, ${testId}, ${variantId}, current_date)`);

  await raw(sql`insert into submission_files (id, workspace_id, endpoint_id, submission_id, public_id, field_key, filename, size, sha256, bytes)
    values (${newId()}, ${workspaceId}, ${endpointId}, ${submissionId}, ${`file_${newId()}`}, 'cv', 'cv.pdf', 4, ${"0".repeat(64)}, '\\x25504446')`);
  await raw(sql`insert into destinations (id, workspace_id, endpoint_id, kind, name)
    values (${destinationId}, ${workspaceId}, ${endpointId}, 'webhook', 'CRM')`);
  await raw(sql`insert into delivery_attempts (id, workspace_id, destination_id, submission_id)
    values (${newId()}, ${workspaceId}, ${destinationId}, ${submissionId})`);
  await raw(sql`insert into invitations (id, workspace_id, email, token_hash, expires_at, invited_by_user_id)
    values (${newId()}, ${workspaceId}, ${`invitee-${newId()}${EMAIL_DOMAIN}`}, ${newId()}, now() + interval '1 day', ${createdByUserId})`);
  await raw(sql`insert into spam_list_entries (id, workspace_id, kind, effect, value)
    values (${newId()}, ${workspaceId}, 'keyword', 'block', 'casino')`);
  await raw(sql`insert into endpoint_spam_policies (id, workspace_id, endpoint_id) values (${newId()}, ${workspaceId}, ${endpointId})`);
  await raw(sql`insert into endpoint_email_policies (id, workspace_id, endpoint_id) values (${newId()}, ${workspaceId}, ${endpointId})`);
  await raw(sql`insert into verdict_api_keys (id, workspace_id, public_id, secret_hash, label, created_by_user_id)
    values (${newId()}, ${workspaceId}, ${`key${newId().replace(/-/g, "").slice(-16)}`}, 'x', 'CRM', ${createdByUserId})`);
}

/** Rows per workspace-scoped table for one workspace, read past row-level security's scoping. */
async function counts(workspaceId: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const table of workspaceScopedTableNames) {
    const [row] = (await unsafeDb.execute(
      sql`select count(*)::int as n from ${sql.identifier(table)} where workspace_id = ${workspaceId}`,
    )) as unknown as { n: number }[];
    out[table] = row.n;
  }
  return out;
}

const every = (n: number) => Object.fromEntries(workspaceScopedTableNames.map((table) => [table, n]));
const exists = async (workspaceId: string) =>
  (await unsafeDb.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.id, workspaceId))).length === 1;

async function main() {
  console.log(`\ndeletion against ${describeDatabase()}`);
  await cleanup();

  // -------------------------------------------------------------------------
  console.log("\ndeleting a workspace");
  {
    const owner = await user("ws-owner");
    const member = await user("ws-member");
    const stranger = await user("ws-stranger");
    const doomed = await workspace("doomed", [[owner, "owner"], [member, "member"]]);
    const neighbour = await workspace("neighbour", [[stranger, "owner"]]);
    await fill(doomed, owner);
    await fill(neighbour, stranger);

    // memberships has two rows in the doomed workspace; everything else one.
    const before = await counts(doomed);
    t("positive control: the fixture filled every workspace-scoped table", before, { ...every(1), memberships: 2 });

    t("a member cannot delete it", await deleteWorkspace(doomed, member), { ok: false, reason: "not-owner" });
    t("nor can someone from another workspace", await deleteWorkspace(doomed, stranger), { ok: false, reason: "not-owner" });
    t("and after both refusals nothing is gone", await counts(doomed), before);

    t("its owner can", await deleteWorkspace(doomed, owner), { ok: true });
    t("the workspace row is gone", await exists(doomed), false);
    t("and every workspace-scoped table is empty for it, the RESTRICT ones included", await counts(doomed), every(0));
    t("the neighbouring workspace is untouched", await counts(neighbour), every(1));
    t(
      "the people are not deleted with it, only their membership",
      (await unsafeDb.select({ id: users.id }).from(users).where(inArray(users.id, [owner, member]))).length,
      2,
    );
    t("deleting it again finds nothing to delete", await deleteWorkspace(doomed, owner), { ok: false, reason: "not-owner" });
  }
}

main()
  .catch((error) => {
    console.error(error);
    fail++;
  })
  .finally(async () => {
    await cleanup();
    await sqlClient.end();
    console.log(`\n${pass} passed, ${fail} failed\n`);
    if (fail > 0) process.exitCode = 1;
  });
