import { eq } from "drizzle-orm";

import type { Database } from "../../db/client.ts";
import { withWorkspace } from "../../db/index.ts";
import {
  memberships,
  splitTests,
  submissionPartials,
  submissions,
  workspaces,
} from "../../db/schema.ts";

/**
 * Deleting a workspace, for good.
 *
 * Unlike endpoints, which are archived so nobody loses leads by accident, this
 * is a hard delete: it is what the privacy page promises when someone asks for
 * their data to go, and a workspace nobody can open again is not worth keeping
 * rows for. Every workspace-scoped table references `workspaces` with
 * `ON DELETE CASCADE`, so deleting the row takes the endpoints, form schemas,
 * submissions, files, partials, destinations, delivery attempts, memberships,
 * invitations, outcome API keys, spam lists and policies, email-verification
 * policies and split tests with it.
 *
 * ## Why three tables go first
 *
 * `submissions`, `submission_partials` and `split_test_variants` point at
 * `form_schemas` with `ON DELETE RESTRICT`, so that a schema version can never
 * be removed out from under a submission that was read against it. A cascade
 * from `workspaces` reaches `form_schemas` and those three tables in the order
 * of their constraint triggers' names, which embed the constraint's OID — so
 * the order follows when each constraint happened to be created, and a
 * database restored from a dump can differ from one built by the migrations.
 * RESTRICT is checked immediately, so in the wrong order the single `DELETE`
 * fails. On a database built by the migrations it currently succeeds
 * (`tests/deletion.test.mts` passes without these three lines); deleting the
 * restricting rows first, in the same transaction, removes the dependency on
 * that order instead of relying on it. Split tests go rather than their
 * variants directly; the variants and exposures cascade from them.
 *
 * Row-level security permits all of it: this runs inside `withWorkspace` for
 * the workspace being deleted, so every policy's `workspace_id =` check is
 * true of every row it touches, and `workspaces` itself carries no policy.
 * No privileged role is needed.
 */

export type DeleteWorkspaceResult =
  | { ok: true }
  | { ok: false; reason: "not-owner" | "not-found" };

/**
 * Deletes the workspace when `userId` is one of its owners.
 *
 * The role is read again inside the deleting transaction, rather than trusted
 * from the page that showed the button, so an owner demoted or removed a
 * moment ago cannot finish the delete they started.
 */
export async function deleteWorkspace(
  workspaceId: string,
  userId: string,
): Promise<DeleteWorkspaceResult> {
  return withWorkspace(workspaceId, async (ws) => {
    const [membership] = await ws.tx
      .select({ role: memberships.role })
      .from(memberships)
      .where(ws.where(memberships, eq(memberships.userId, userId)))
      .limit(1)
      .for("update");
    if (!membership || membership.role !== "owner") return { ok: false, reason: "not-owner" };

    const deleted = await purgeWorkspace(ws.tx, workspaceId);
    return deleted ? { ok: true } : { ok: false, reason: "not-found" };
  });
}

/**
 * The deletes themselves, on a transaction the caller already holds.
 *
 * Shared with account deletion, which removes a person's solo workspaces in
 * the same transaction as the person. The caller must have set
 * `app.workspace_id` to this workspace, or left it unset; under any other
 * workspace the policies would hide these rows and the deletes would quietly
 * do nothing.
 */
export async function purgeWorkspace(tx: Database, workspaceId: string): Promise<boolean> {
  await tx.delete(submissions).where(eq(submissions.workspaceId, workspaceId));
  await tx.delete(submissionPartials).where(eq(submissionPartials.workspaceId, workspaceId));
  await tx.delete(splitTests).where(eq(splitTests.workspaceId, workspaceId));

  const deleted = await tx
    .delete(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .returning({ id: workspaces.id });
  return deleted.length > 0;
}
