/**
 * Self-serve deletion: a workspace, and an account, and transferring a
 * workspace's ownership, which is what unblocks an account deletion that
 * would otherwise strand teammates.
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
 *   2. **Authorization.** Only an owner deletes or transfers a workspace, and
 *      only to someone already in it; an account deletion that would strand
 *      teammates is refused and changes nothing.
 *
 * Each "nothing was deleted" assertion has a positive control beside it: the
 * same rows are counted before, and a neighbouring workspace's rows are
 * counted after, so an empty result cannot pass for a fixture that wrote
 * nothing.
 *
 *   docker compose up -d && npm run db:migrate && npm run test:deletion:db
 */

import { and, eq, inArray, sql } from "drizzle-orm";

import { sqlClient, unsafeDb } from "../src/db/client.ts";
import { describeDatabase } from "../src/db/env.ts";
import { newEndpointPublicId, newId, newSubmissionPublicId } from "../src/db/ids.ts";
import {
  authSessions,
  emailCodes,
  endpoints,
  memberships,
  users,
  verdictApiKeys,
  workspaces,
  workspaceScopedTableNames,
} from "../src/db/schema.ts";
import { deleteWorkspace } from "../src/lib/workspaces/delete.ts";
import { removeMember, transferOwnership } from "../src/lib/workspaces/queries.ts";
import {
  accountDeletionPlan,
  blockedDeletionMessage,
  deleteAccount,
} from "../src/lib/auth/delete-account.ts";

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

/** user id → role in one workspace, read past row-level security's scoping. */
async function roles(workspaceId: string): Promise<Record<string, string>> {
  const rows = await unsafeDb
    .select({ userId: memberships.userId, role: memberships.role })
    .from(memberships)
    .where(eq(memberships.workspaceId, workspaceId));
  return Object.fromEntries(rows.map((row) => [row.userId, row.role]).sort());
}

async function membershipOf(workspaceId: string, userId: string): Promise<string> {
  const [row] = await unsafeDb
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.workspaceId, workspaceId), eq(memberships.userId, userId)));
  return row.id;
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

  // -------------------------------------------------------------------------
  console.log("\ntransferring ownership");
  {
    const owner = await user("tx-owner");
    const member = await user("tx-member");
    const coOwner = await user("tx-co-owner");
    const outsider = await user("tx-outsider");
    const handed = await workspace("handed", [[owner, "owner"], [member, "member"]]);
    const coOwned = await workspace("co-owned", [[owner, "owner"], [coOwner, "owner"]]);
    const elsewhere = await workspace("elsewhere", [[outsider, "owner"], [member, "member"]]);

    const ownerShip = await membershipOf(handed, owner);
    const memberShip = await membershipOf(handed, member);
    const outsiderShip = await membershipOf(elsewhere, outsider);
    const before = await roles(handed);
    t("positive control: one owner and one member to start", Object.values(before).sort(), ["member", "owner"]);

    t("a member cannot transfer it", await transferOwnership(handed, member, ownerShip), { ok: false, reason: "not-owner" });
    t(
      "nor can the owner of another workspace",
      await transferOwnership(handed, outsider, memberShip),
      { ok: false, reason: "not-owner" },
    );
    t(
      "the owner cannot hand it to someone who isn't in it, even by a real membership id from elsewhere",
      await transferOwnership(handed, owner, outsiderShip),
      { ok: false, reason: "not-found" },
    );
    t("nor to something that isn't an id at all", await transferOwnership(handed, owner, "not-a-uuid"), { ok: false, reason: "not-found" });
    t("nor to themselves", await transferOwnership(handed, owner, ownerShip), { ok: false, reason: "self" });
    t(
      "nor to someone who already owns it",
      await transferOwnership(coOwned, owner, await membershipOf(coOwned, coOwner)),
      { ok: false, reason: "already-owner" },
    );
    t("and after every refusal no role has changed", await roles(handed), before);
    t("including in the workspace the stray id belonged to", (await roles(elsewhere))[outsider], "owner");

    t("the owner can hand it to a member", await transferOwnership(handed, owner, memberShip), { ok: true });
    const after = await roles(handed);
    t("who is now its owner", after[member], "owner");
    t("while the previous owner stays, as a regular member", after[owner], "member");
    t("and nobody was added or removed", Object.keys(after).length, 2);
    t("the member's role in another workspace is untouched", (await roles(elsewhere))[member], "member");
    t(
      "the previous owner can no longer transfer it",
      await transferOwnership(handed, owner, memberShip),
      { ok: false, reason: "not-owner" },
    );

    // A sole owner still cannot be removed, so a workspace is never left ownerless.
    t("the new sole owner cannot be removed", await removeMember(handed, memberShip), { ok: false, reason: "last-owner" });
    t("the previous owner can be, now that someone else owns it", await removeMember(handed, ownerShip), { ok: true });
    t("which leaves exactly the new owner", Object.values(await roles(handed)), ["owner"]);
  }

  // -------------------------------------------------------------------------
  console.log("\ndeleting an account");
  {
    const me = await user("me");
    const teammate = await user("teammate");
    const otherOwner = await user("other-owner");
    const coOwner = await user("co-owner");

    const solo = await workspace("solo", [[me, "owner"]]);
    const stranding = await workspace("stranding", [[me, "owner"], [teammate, "member"]]);
    const theirs = await workspace("theirs", [[otherOwner, "owner"], [me, "member"]]);
    const shared = await workspace("shared", [[me, "owner"], [coOwner, "owner"]]);
    for (const id of [solo, stranding, theirs, shared]) await fill(id, me);

    await unsafeDb.insert(authSessions).values([
      { sessionToken: `me-${newId()}`, userId: me, expires: new Date(Date.now() + 86_400_000) },
      { sessionToken: `me-${newId()}`, userId: me, expires: new Date(Date.now() + 86_400_000) },
      { sessionToken: `mate-${newId()}`, userId: teammate, expires: new Date(Date.now() + 86_400_000) },
    ]);
    await unsafeDb.insert(emailCodes).values({
      email: `me${EMAIL_DOMAIN}`,
      codeHash: "x",
      expiresAt: new Date(Date.now() + 600_000),
    });

    const plan = await accountDeletionPlan(me);
    const names = (list: { slug: string }[]) => list.map((w) => w.slug.slice(PREFIX.length)).sort();
    t("the plan deletes the workspace only I am in", names(plan.deletes), ["solo"]);
    t("leaves the ones someone else can still run", names(plan.leaves), ["shared", "theirs"]);
    t("and is blocked by the one I alone own with a teammate in it", names(plan.blocks), ["stranding"]);
    t("naming how many people it would strand", plan.blocks[0]?.otherMembers, 1);

    const blocked = await deleteAccount(me);
    t("deleting is refused while that is so", blocked.ok ? "deleted" : blocked.reason, "blocked");
    const message = !blocked.ok && blocked.reason === "blocked" ? blockedDeletionMessage(blocked.plan.blocks) : "";
    t(
      "and the refusal names the workspace and points to transferring it from its members page",
      [message.includes(`${PREFIX}stranding`), /transfer ownership/i.test(message), message.includes("members page"), /ask us/i.test(message)],
      [true, true, true, false],
    );
    t("and nothing was deleted: the solo workspace's data is all there", await counts(solo), every(1));
    t("nor the account", (await unsafeDb.select({ id: users.id }).from(users).where(eq(users.id, me))).length, 1);
    t(
      "nor its sessions",
      (await unsafeDb.select().from(authSessions).where(eq(authSessions.userId, me))).length,
      2,
    );

    // The way out the screen offers first: hand that workspace to the teammate.
    t(
      "transferring the stranding workspace to the teammate works",
      await transferOwnership(stranding, me, await membershipOf(stranding, teammate)),
      { ok: true },
    );
    const replanned = await accountDeletionPlan(me);
    t("and it no longer blocks: it is one I leave", [names(replanned.blocks), names(replanned.leaves)], [[], ["shared", "stranding", "theirs"]]);

    const done = await deleteAccount(me);
    t("then the account deletes", done.ok, true);
    t("reporting the workspace that went with it", done.ok ? names(done.deletedWorkspaces) : null, ["solo"]);
    t("the account row is gone", (await unsafeDb.select({ id: users.id }).from(users).where(eq(users.id, me))).length, 0);
    t("and every sign-in session, which signs it out everywhere", (await unsafeDb.select().from(authSessions).where(eq(authSessions.userId, me))).length, 0);
    t(
      "and its outstanding sign-in codes",
      (await unsafeDb.select().from(emailCodes).where(eq(emailCodes.email, `me${EMAIL_DOMAIN}`))).length,
      0,
    );
    t("the solo workspace is gone, all of it", [await exists(solo), await counts(solo)], [false, every(0)]);

    // The ones left behind carry on, minus one membership each.
    t("the transferred workspace carries on, owned by the teammate", [await exists(stranding), await roles(stranding)], [true, { [teammate]: "owner" }]);
    for (const [name, id] of [["theirs", theirs], ["shared", shared], ["stranding", stranding]] as const) {
      const left = await counts(id);
      t(`${name} still exists with its data`, [await exists(id), left.submissions, left.endpoints], [true, 1, 1]);
      t(`${name} has one member fewer`, left.memberships, 1);
    }
    const [key] = await unsafeDb
      .select({ createdBy: verdictApiKeys.createdByUserId })
      .from(verdictApiKeys)
      .where(eq(verdictApiKeys.workspaceId, theirs));
    t("a key I created in their workspace stays, no longer naming me", key, { createdBy: null });
    t(
      "a teammate's session is not touched",
      (await unsafeDb.select().from(authSessions).where(eq(authSessions.userId, teammate))).length,
      1,
    );
    t("deleting it again finds no account", ((await deleteAccount(me)) as { reason?: string }).reason, "not-found");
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
