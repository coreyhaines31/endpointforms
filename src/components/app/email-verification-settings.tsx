"use client";

import { useActionState } from "react";
import { saveEmailVerificationAction } from "@/actions/email-verification";
import { idleFormState } from "@/actions/form-state";
import { Field, FormMessage, SubmitButton } from "@/components/app/forms";
import type { EmailVerificationSettings } from "@/lib/email-verification/types";

export function EmailVerificationSettingsForm({ slug, publicId, settings }: { slug: string; publicId: string; settings: EmailVerificationSettings }) {
  const [state, action] = useActionState(saveEmailVerificationAction, idleFormState);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="publicId" value={publicId} />
      <label className="flex items-start gap-3 text-sm">
        <input className="mt-1 size-4 accent-foreground" type="checkbox" name="enabled" defaultChecked={settings.enabled} />
        <span>Verify submitted email addresses with Truelist. This sends the selected email field to Truelist and uses your account’s verification allowance.</span>
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Email field name" name="fieldKey" defaultValue={settings.fieldKey} maxLength={120} required hint="The exact field key in your form, such as email or work_email." />
        <Field label="Truelist API key" name="apiKey" type="password" autoComplete="new-password" maxLength={512} placeholder={settings.hasApiKey ? "Key saved — leave blank to keep it" : "Paste your API key"} hint="Encrypted when saved. Find your key in your Truelist account." />
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input className="mt-1 size-4 accent-foreground" type="checkbox" name="blockInvalid" defaultChecked={settings.blockInvalid} />
        <span>Keep invalid addresses in the inbox and skip their destinations. Risky, disposable and unknown results still forward.</span>
      </label>
      {settings.hasApiKey ? <label className="flex items-center gap-3 text-sm text-muted-foreground"><input className="size-4 accent-foreground" type="checkbox" name="removeApiKey" />Remove the saved key (turn verification off first).</label> : null}
      <p className="text-sm text-muted-foreground">Verification runs after a submission is accepted, before forwarding. Timeouts and service errors are marked unknown and still forward. Settings apply to new submissions; in-flight checks may finish. Historical results are kept.</p>
      <SubmitButton pendingLabel="Saving…" variant="quiet">Save verification</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
