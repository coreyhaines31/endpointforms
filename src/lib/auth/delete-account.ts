import { eq, inArray, sql } from "drizzle-orm";

import { unsafeDb, type Database } from "../../db/client.ts";
import {
  authVerificationTokens,
  emailCodes,
  memberships,
  users,
  workspaces,
} from "../../db/schema.ts";
import { purgeWorkspace } from "../workspaces/delete.ts";

/**
 * Deleting your own account.
 *
 * ## What happens to each workspace you are in
 *
 * The rule is "nobody else loses anything they could not have lost anyway":
 *
 * - **Deleted with the account**: workspaces where you are the only person.
 *   Nobody else can open them, so keeping them would keep data that belongs
 *   to nobody. The confirmation screen names each one before anything goes.
 * - **Left**: workspaces where you are a member, or one of several owners.
 *   Your membership goes and the workspace carries on.
 * - **Blocks the deletion**: workspaces where you are the only owner and other
 *   people are members. Deleting the account would leave them in a workspace
 *   nobody can manage, and deleting the workspace would delete their work. The
 *   screen points you to the workspace's members page to transfer ownership
 *   to one of them (`transferOwnership` in `../workspaces/queries.ts`), or to
 *   delete that workspace yourself. Once it is transferred you are a regular
 *   member there, so it moves to "left" and deletion goes ahead.
 *
 * ## What goes with the person
 *
 * The `users` row, and with it, by `ON DELETE CASCADE`, their memberships,
 * sign-in sessions (which signs them out everywhere) and linked sign-in
 * providers. Sign-in codes and magic-link tokens are keyed by email address
 * rather than by a foreign key, so they are deleted by address. Columns that
 * record who did something — who created a key, who reviewed a spam call —
 * are `ON DELETE SET NULL`, so other people's history stays readable without
 * naming someone who left.
 *
 * ## Why this uses the unscoped connection
 *
 * It spans workspaces by definition, the same as `listWorkspacesForUser`. The
 * app role owns every table and the isolation policies permit a transaction
 * with no `app.workspace_id` set, so no privileged role is involved. Each solo
 * workspace is deleted with `app.workspace_id` set to it, exactly as
 * `deleteWorkspace` does.
 */

export type AccountWorkspace = { id: string; slug: string; name: string };

export type AccountDeletionPlan = {
  /** Deleted with the account: you are the only person in them. */
  deletes: AccountWorkspace[];
  /** You leave them; they carry on without you. */
  leaves: AccountWorkspace[];
  /** You are the only owner and others are members. Deletion is refused. */
  blocks: (AccountWorkspace & { otherMembers: number })[];
};

export type DeleteAccountResult =
  | { ok: true; deletedWorkspaces: AccountWorkspace[] }
  | { ok: false; reason: "blocked"; plan: AccountDeletionPlan }
  | { ok: false; reason: "not-found" };

/** Why a blocked deletion was refused, and the way out: transfer, or delete. */
export function blockedDeletionMessage(blocks: AccountDeletionPlan["blocks"]): string {
  const names = blocks.map((workspace) => workspace.name).join(", ");
  return `Your account was not deleted. You are the only owner of ${names}, and other people use it. Transfer ownership to one of them from the workspace’s members page first, or delete the workspace.`;
}

/** What deleting this person's account would do, for the confirmation screen. */
export async function accountDeletionPlan(userId: string): Promise<AccountDeletionPlan> {
  return planWithin(unsafeDb, userId, { lock: false });
}

/**
 * Deletes the account, or refuses and says why.
 *
 * The plan is worked out again inside the deleting transaction, with the
 * person's workspaces locked first. Locking matters because accepting an
 * invitation inserts a membership, which has to take a key-share lock on the
 * workspace row: a teammate joining a "solo" workspace in the same instant
 * either lands before the plan is read, and the workspace is left rather than
 * deleted, or waits until after.
 */
export async function deleteAccount(userId: string): Promise<DeleteAccountResult> {
  return unsafeDb.transaction(async (tx) => {
    const db = tx as unknown as Database;
    const plan = await planWithin(db, userId, { lock: true });
    if (plan.blocks.length > 0) return { ok: false, reason: "blocked", plan };

    for (const workspace of plan.deletes) {
      await db.execute(sql`select set_config('app.workspace_id', ${workspace.id}, true)`);
      await purgeWorkspace(db, workspace.id);
    }
    await db.execute(sql`select set_config('app.workspace_id', '', true)`);

    const [user] = await db
      .delete(users)
      .where(eq(users.id, userId))
      .returning({ email: users.email });
    if (!user) return { ok: false, reason: "not-found" };

    const email = user.email.trim().toLowerCase();
    await db.delete(emailCodes).where(sql`lower(${emailCodes.email}) = ${email}`);
    await db
      .delete(authVerificationTokens)
      .where(sql`lower(${authVerificationTokens.identifier}) = ${email}`);

    return { ok: true, deletedWorkspaces: plan.deletes };
  });
}

async function planWithin(
  db: Database,
  userId: string,
  options: { lock: boolean },
): Promise<AccountDeletionPlan> {
  const mine = await db
    .select({ workspaceId: memberships.workspaceId })
    .from(memberships)
    .where(eq(memberships.userId, userId));
  const ids = mine.map((row) => row.workspaceId);
  const plan: AccountDeletionPlan = { deletes: [], leaves: [], blocks: [] };
  if (ids.length === 0) return plan;

  if (options.lock) {
    await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(inArray(workspaces.id, ids))
      .orderBy(workspaces.id)
      .for("update");
  }

  const rows = await db
    .select({
      id: workspaces.id,
      slug: workspaces.slug,
      name: workspaces.name,
      role: sql<string>`max(case when ${memberships.userId} = ${userId} then ${memberships.role}::text end)`,
      members: sql<number>`count(*)::int`,
      owners: sql<number>`(count(*) filter (where ${memberships.role} = 'owner'))::int`,
    })
    .from(workspaces)
    .innerJoin(memberships, eq(memberships.workspaceId, workspaces.id))
    .where(inArray(workspaces.id, ids))
    .groupBy(workspaces.id, workspaces.slug, workspaces.name)
    .orderBy(workspaces.name);

  for (const row of rows) {
    const workspace = { id: row.id, slug: row.slug, name: row.name };
    if (row.members <= 1) plan.deletes.push(workspace);
    else if (row.role === "owner" && row.owners <= 1) {
      plan.blocks.push({ ...workspace, otherMembers: row.members - 1 });
    } else plan.leaves.push(workspace);
  }
  return plan;
}
