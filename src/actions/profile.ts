"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { setDisplayName } from "@/lib/auth/account";

export async function updateProfile(form: FormData) {
  const user = await requireUser();
  const name = form.get("name");
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return "Enter a display name of 1–100 characters.";
  }
  await setDisplayName(user.id, name.trim());
  revalidatePath("/(app)", "layout");
  return null;
}
