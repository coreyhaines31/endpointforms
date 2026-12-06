"use server";

import { revalidatePath } from "next/cache";
import { formError, formSuccess, type FormState } from "@/actions/form-state";
import { requireMember } from "@/actions/guards";
import { emailPolicyInput, saveEmailSettings } from "@/lib/email-verification/settings";

export async function saveEmailVerificationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const access = await requireMember(String(formData.get("slug") ?? ""));
  if ("error" in access) return access.error;
  const publicId = String(formData.get("publicId") ?? "");
  const parsed = emailPolicyInput.safeParse({
    enabled: formData.get("enabled") === "on",
    fieldKey: String(formData.get("fieldKey") ?? "email"),
    blockInvalid: formData.get("blockInvalid") === "on",
    apiKey: String(formData.get("apiKey") ?? ""),
    removeApiKey: formData.get("removeApiKey") === "on",
  });
  if (!parsed.success) return formError("Check the email field name and API key, then try again.");
  if (parsed.data.enabled && parsed.data.removeApiKey) return formError("Turn verification off before removing its API key.");
  try {
    if (!await saveEmailSettings(access.workspace.id, publicId, parsed.data)) return formError("That endpoint is no longer here.");
  } catch {
    return formError("Could not save verification. Enabling it requires a Truelist API key.");
  }
  revalidatePath(`/app/${access.workspace.slug}/endpoints/${publicId}`);
  return formSuccess("Email verification settings saved. They apply to new submissions.");
}
