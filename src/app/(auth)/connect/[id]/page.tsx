import { cookies } from "next/headers";

import { cancelOAuthAction } from "@/actions/oauth";
import { EmailCodeSignInForm } from "@/components/app/forms";
import { OAuthConsentForm } from "@/components/app/oauth-forms";
import { currentUser } from "@/lib/auth/session";
import { defaultWorkspaceName } from "@/lib/account/onboarding";
import { consentCookieName, isLoopback } from "@/lib/oauth/config";
import { oauthConsentAccount, readAuthorization } from "@/lib/oauth/grants";

const permissions: Record<string, string> = {
  "endpoints:read": "View form definitions, embed snippets and endpoint statistics.",
  "endpoints:write": "Create forms, change existing fields, and archive or restore endpoints.",
  "submissions:read": "Read and export submitted lead details, which can include personal information.",
};

export default async function ConnectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let pending: Awaited<ReturnType<typeof readAuthorization>>;
  try {
    pending = await readAuthorization(id, (await cookies()).get(consentCookieName(id))?.value);
  } catch {
    return <><h1 className="text-h2">Connection request ended</h1><p className="mt-4 text-muted-foreground">Close this window and start a new connection from your AI app.</p></>;
  }
  const user = await currentUser();
  const account = user ? await oauthConsentAccount(user.id) : null;
  const owned = account?.memberships.filter((workspace) => workspace.role === "owner") ?? [];
  const redirect = new URL(pending.parameters.redirect_uri);
  const scopes = pending.parameters.scope?.split(" ") ?? [];
  return (
    <>
      <h1 className="text-h2">Connect {pending.client.name}</h1>
      <p className="mt-3 text-sm text-muted-foreground">This app is requesting access to one Endpoint Forms workspace.</p>
      <p className="mt-4 break-all rounded-md border border-border bg-secondary p-3 text-sm">Returns to <strong>{redirect.host}</strong></p>
      {isLoopback(redirect.hostname) ? <p className="mt-3 text-sm text-muted-foreground">This callback runs on your device. Connect only the local app you started.</p> : null}
      <p className="mt-4 text-sm text-muted-foreground">Approve access only if this is the app you meant to connect.</p>
      <ul className="mt-5 list-disc space-y-2 pl-5 text-sm">
        {scopes.map((scope) => <li key={scope}>{permissions[scope]}</li>)}
      </ul>
      {!scopes.includes("submissions:read") ? <p className="mt-3 text-sm text-muted-foreground">Reading lead content requires a separate permission.</p> : null}
      {!user || !account?.verified ? (
        <div className="mt-7 border-t border-border pt-6">
          <p className="mb-4 text-sm text-muted-foreground">Sign in with an email code to verify the account you’re connecting. A new account is created if needed.</p>
          <EmailCodeSignInForm next={`/connect/${id}`} />
        </div>
      ) : (
        <>
          <p className="mt-6 break-all text-sm text-muted-foreground">Signed in as {user.email}</p>
          {account.memberships.length && !owned.length ? <p className="mt-4 text-sm text-destructive">Only a workspace owner can connect an app. Ask your workspace owner to connect it.</p>
            : <OAuthConsentForm requestId={id} workspaces={owned} defaultName={defaultWorkspaceName(user.email)} />}
        </>
      )}
      <form action={cancelOAuthAction} className="mt-4 text-center">
        <input type="hidden" name="requestId" value={id} />
        <button type="submit" className="rounded-sm text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Cancel</button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">Connections last up to 30 days. Inactivity may end them sooner. Workspace owners can disconnect them in settings.</p>
    </>
  );
}
