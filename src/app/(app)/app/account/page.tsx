import Link from "next/link";

import { deleteAccountAction } from "@/actions/account";
import { Container } from "@/components/container";
import { ConfirmDeleteForm } from "@/components/app/forms";
import { Panel, PanelBody, PanelHeader } from "@/components/app/panel";
import { accountDeletionPlan } from "@/lib/auth/delete-account";
import { requireUser } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/site";

/**
 * `/app/account` — the signed-in person's own account, and deleting it.
 *
 * The page says what will happen to each workspace before anything does, in
 * the three groups `src/lib/auth/delete-account.ts` sorts them into. `account`
 * is a reserved workspace slug, so this route can never shadow a workspace.
 */
export default async function AccountPage() {
  const user = await requireUser("/app/account");
  const plan = await accountDeletionPlan(user.id);
  const blocked = plan.blocks.length > 0;

  return (
    <Container className="max-w-[44rem] pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">Account</p>
      <h1 className="mt-4 text-h2">Your account</h1>
      <p className="mt-3 text-base text-muted-foreground wrap-anywhere">
        Signed in as <span className="text-foreground">{user.email}</span>. Change your
        display name from <strong className="font-medium text-foreground">Profile settings</strong>{" "}
        in the menu at the bottom of the sidebar.
      </p>

      <Panel className="mt-8">
        <PanelHeader
          title="Delete account"
          description="Deletes your sign-in and your profile, removes you from every workspace, and signs you out on every device. This cannot be undone."
        />
        <PanelBody className="space-y-5">
          {plan.blocks.map((workspace) => (
            <div
              key={workspace.id}
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive-surface px-4 py-3 text-sm text-foreground"
            >
              <p className="font-medium">
                You are the only owner of {workspace.name}, and{" "}
                {workspace.otherMembers === 1
                  ? "1 other person uses it"
                  : `${workspace.otherMembers} other people use it`}
                .
              </p>
              <p className="mt-1 text-muted-foreground">
                Deleting your account would leave them in a workspace nobody can manage.
                First{" "}
                <Link
                  href={`/app/${workspace.slug}/settings`}
                  className="rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  delete the workspace in its settings
                </Link>
                , or{" "}
                <a
                  href={`${SITE_URL.replace(/\/+$/, "")}/support`}
                  className="rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  ask us to hand it to someone else
                </a>
                .
              </p>
            </div>
          ))}

          {plan.deletes.length > 0 ? (
            <div className="text-sm text-muted-foreground">
              <p className="text-foreground">
                Deleted with your account, because nobody else is in{" "}
                {plan.deletes.length === 1 ? "it" : "them"}:
              </p>
              <WorkspaceList workspaces={plan.deletes} />
              <p className="mt-2 max-w-[62ch]">
                Everything in {plan.deletes.length === 1 ? "it" : "them"} goes too: endpoints,
                forms, submissions, attached files, destinations, API keys and split tests.
                Forms pointed at {plan.deletes.length === 1 ? "it" : "them"} stop accepting
                submissions. Export your submissions first if you want to keep them.
              </p>
            </div>
          ) : null}

          {plan.leaves.length > 0 ? (
            <div className="text-sm text-muted-foreground">
              <p className="text-foreground">
                You leave {plan.leaves.length === 1 ? "this one" : "these"}, and{" "}
                {plan.leaves.length === 1 ? "it carries" : "they carry"} on without you:
              </p>
              <WorkspaceList workspaces={plan.leaves} />
            </div>
          ) : null}

          <p className="max-w-[62ch] text-sm text-muted-foreground">
            Your account is removed from the app at once. Erased data leaves the database
            provider’s backups as they roll over.
          </p>

          <ConfirmDeleteForm
            action={deleteAccountAction}
            expected={user.email}
            caseInsensitive
            label={`Type ${user.email} to confirm`}
            buttonLabel="Delete my account"
            disabled={blocked}
          />
        </PanelBody>
      </Panel>
    </Container>
  );
}

function WorkspaceList({ workspaces }: { workspaces: { id: string; slug: string; name: string }[] }) {
  return (
    <ul className="mt-1 list-disc pl-5">
      {workspaces.map((workspace) => (
        <li key={workspace.id} className="mt-1">
          <Link
            href={`/app/${workspace.slug}`}
            className="rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {workspace.name}
          </Link>{" "}
          <span className="font-mono">{workspace.slug}</span>
        </li>
      ))}
    </ul>
  );
}
