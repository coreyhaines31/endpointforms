"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { formError, formSuccess, type FormState } from "@/actions/form-state";
import { requireOwner } from "@/actions/guards";
import { requireUser } from "@/lib/auth/session";
import {
  createWorkspace,
  removeMember,
  renameWorkspace,
  transferOwnership,
} from "@/lib/workspaces/queries";
import { SLUG_MESSAGES, validateWorkspaceSlug } from "@/lib/workspaces/slug";
import { deleteWorkspace } from "@/lib/workspaces/delete";

/**
 * Workspace mutations.
 *
 * Every one of these re-derives the workspace from the slug **and** the session
 * user, through the guards in `./guards.ts`. A workspace id posted in a form
 * field is an attacker's field, so no action here accepts one: the id it acts on
 * is the one a membership check just produced.
 */

const nameSchema = z.string().trim().min(1).max(120);

const MESSAGES = {
  nameEmpty: "Give the workspace a name.",
  nameTooLong: "That name is too long.",
} as const;

export async function createWorkspaceAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const name = nameSchema.safeParse(String(formData.get("name") ?? ""));
  if (!name.success) {
    const raw = String(formData.get("name") ?? "").trim();
    return formError(raw.length === 0 ? MESSAGES.nameEmpty : MESSAGES.nameTooLong);
  }

  const slug = validateWorkspaceSlug(formData.get("slug"));
  if (!slug.ok) return formError(slug.message);

  const created = await createWorkspace({
    slug: slug.slug,
    name: name.data,
    userId: user.id,
  });

  if (!created.ok) return formError(SLUG_MESSAGES.taken);

  // The app bar's workspace list lives in `(app)/layout.tsx`. Without this the
  // client Router Cache serves the layout it already has, and the workspace
  // someone just created is missing from the switcher they are looking at.
  revalidatePath("/app", "layout");
  redirect(`/app/${created.slug}`);
}

export async function renameWorkspaceAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireOwner(String(formData.get("slug") ?? ""));
  if ("error" in access) return access.error;

  const name = nameSchema.safeParse(String(formData.get("name") ?? ""));
  if (!name.success) {
    const raw = String(formData.get("name") ?? "").trim();
    return formError(raw.length === 0 ? MESSAGES.nameEmpty : MESSAGES.nameTooLong);
  }

  await renameWorkspace(access.workspace.id, name.data);
  revalidatePath(`/app/${access.workspace.slug}`, "layout");

  return formSuccess("Saved.");
}

export async function removeMemberAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const access = await requireOwner(String(formData.get("slug") ?? ""));
  if ("error" in access) return access.error;

  const membershipId = String(formData.get("membershipId") ?? "");
  const result = await removeMember(access.workspace.id, membershipId);

  if (!result.ok) {
    return formError(
      result.reason === "last-owner"
        ? "A workspace needs at least one owner, so this one can’t be removed."
        : "That person is no longer a member.",
    );
  }

  revalidatePath(`/app/${access.workspace.slug}/members`);
  return formSuccess("Removed.");
}

/**
 * Makes another member the owner, and the caller a regular member.
 *
 * Owners only, and only when the workspace's URL name was typed exactly, the
 * same confirmation deleting a workspace takes. The target is a membership id
 * from the form, which `transferOwnership` looks up inside this workspace only,
 * and it checks the caller's owner role again inside the same transaction.
 */
export async function transferOwnershipAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const access = await requireOwner(String(formData.get("slug") ?? ""));
  if ("error" in access) return access.error;

  const membershipId = String(formData.get("membershipId") ?? "");
  if (!membershipId) return formError("Choose who to hand the workspace to.");

  if (String(formData.get("confirm") ?? "").trim() !== access.workspace.slug) {
    return formError(`Type ${access.workspace.slug} exactly to confirm.`);
  }

  const result = await transferOwnership(access.workspace.id, user.id, membershipId);
  if (!result.ok) {
    return formError(
      {
        "not-owner": "Only an owner can transfer this workspace.",
        "not-found": "That person is no longer a member.",
        self: "You already own this workspace. Choose someone else.",
        "already-owner": "They’re already an owner.",
      }[result.reason],
    );
  }

  // The role shows in the workspace switcher and gates every owner control in
  // this workspace's pages, so the whole layout is stale, not just this page.
  revalidatePath("/app", "layout");
  return formSuccess("Done. They own the workspace now, and you’re a member.");
}

/**
 * Deletes the workspace and everything in it. Owners only, and only when the
 * workspace's URL name was typed exactly, which is what makes a stray click
 * on the button harmless. `deleteWorkspace` checks the owner role again inside
 * the deleting transaction.
 */
export async function deleteWorkspaceAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const access = await requireOwner(String(formData.get("slug") ?? ""));
  if ("error" in access) return access.error;

  if (String(formData.get("confirm") ?? "").trim() !== access.workspace.slug) {
    return formError(`Type ${access.workspace.slug} exactly to confirm.`);
  }

  const result = await deleteWorkspace(access.workspace.id, user.id);
  if (!result.ok) {
    return formError(
      result.reason === "not-owner"
        ? "Only an owner can delete this workspace."
        : "That workspace is no longer here.",
    );
  }

  revalidatePath("/app", "layout");
  redirect("/app");
}
