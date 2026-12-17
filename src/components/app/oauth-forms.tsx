"use client";

import { useActionState } from "react";

import { connectOAuthAction, revokeOAuthAction } from "@/actions/oauth";
import { idleFormState } from "@/actions/form-state";
import { Field, FormMessage, SubmitButton } from "@/components/app/forms";

export function OAuthConsentForm({ requestId, workspaces, defaultName }: {
  requestId: string; workspaces: { slug: string; name: string }[]; defaultName: string;
}) {
  const [state, action] = useActionState(connectOAuthAction, idleFormState);
  return (
    <form action={action} className="mt-6">
      <input type="hidden" name="requestId" value={requestId} />
      {workspaces.length ? (
        <label className="block text-sm font-medium">
          Workspace
          <select name="workspace" defaultValue={workspaces[0].slug} className="mt-2 w-full rounded-md border border-border-control bg-background px-3 py-2.5 text-foreground">
            {workspaces.map((workspace) => <option key={workspace.slug} value={workspace.slug}>{workspace.name}</option>)}
          </select>
        </label>
      ) : <Field label="Workspace name" name="companyName" defaultValue={defaultName} maxLength={120} required />}
      <div className="mt-5">
        <SubmitButton className="w-full" pendingLabel="Connecting…">{workspaces.length ? "Connect app" : "Create workspace and connect"}</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function OAuthDisconnectForm({ slug, grantId }: { slug: string; grantId: string }) {
  const [state, action] = useActionState(revokeOAuthAction, idleFormState);
  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="grantId" value={grantId} />
      <SubmitButton variant="quiet" pendingLabel="Disconnecting…">Disconnect</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
