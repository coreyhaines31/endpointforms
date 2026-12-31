"use server";

import { redirect } from "next/navigation";

import { signOut } from "@/auth";
import { formError, type FormState } from "@/actions/form-state";
import { deleteAccount } from "@/lib/auth/delete-account";
import { requireUser } from "@/lib/auth/session";

/**
 * Deletes the signed-in person's account.
 *
 * Confirmed by typing the account's email address. The rules for which
 * workspaces go with it, and which ones block it, are in
 * `src/lib/auth/delete-account.ts`; this only turns its answer into a sentence.
 *
 * Deleting the user row deletes every session row with it, so the account is
 * signed out on every device at once. `signOut` then clears this browser's
 * cookie and sends it to the sign-in page.
 */
export async function deleteAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/account");

  const typed = String(formData.get("confirm") ?? "").trim().toLowerCase();
  if (typed !== user.email.trim().toLowerCase()) {
    return formError(`Type ${user.email} exactly to confirm.`);
  }

  const result = await deleteAccount(user.id);
  if (!result.ok) {
    if (result.reason === "not-found") redirect("/login");
    const names = result.plan.blocks.map((workspace) => workspace.name).join(", ");
    return formError(
      `Your account was not deleted. You are the only owner of ${names}, and other people use it. Delete that workspace first, or ask us to hand it over.`,
    );
  }

  await signOut({ redirectTo: "/login?deleted=1" });
  return formError("Your account was deleted.");
}
