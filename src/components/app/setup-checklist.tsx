"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { Circle, CircleCheck } from "lucide-react";

import { CopyBlock } from "@/components/app/copy";
import { Panel, PanelHeader } from "@/components/app/panel";
import { formPageUrl } from "@/lib/embed/snippets";
import { endpointUrl } from "@/lib/workspaces/endpoint-url";
import {
  setupProgress,
  setupStorageKeys,
  type SetupFacts,
  type SetupStepId,
} from "@/lib/workspaces/setup-checklist";

/**
 * "Get your first submission", on the workspace overview.
 *
 * The steps and whether each is done come from `setupProgress`, which reads
 * only what the workspace already holds. This component adds the two things
 * only a browser knows: whether this person has opened the inbox, and whether
 * they hid the checklist. Both are in local storage, one key per workspace,
 * because neither is worth a column.
 *
 * Hiding is offered only once a submission has arrived. Before that the
 * checklist is the most useful thing on the page, and a workspace that hid it
 * on day one would have nothing telling it what to do next.
 */

const actionClass =
  "inline-flex shrink-0 items-center rounded-md border border-border-control px-2.5 py-1.5 text-sm font-medium text-foreground hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const textLinkClass =
  "rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Same-tab writes do not fire `storage`, so writes here announce themselves. */
const LOCAL_EVENT = "endpointforms:setup-storage";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCAL_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCAL_EVENT, onChange);
  };
}

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    // Storage can throw on access alone in a locked-down browser.
    return false;
  }
}

function writeFlag(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Nothing to do: the checklist simply stays visible.
  }
  window.dispatchEvent(new Event(LOCAL_EVENT));
}

/** `null` on the server and during hydration, when local storage is unknown. */
function useFlag(key: string): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => readFlag(key),
    () => null,
  );
}

export function SetupChecklist({
  slug,
  renderDomain,
  docsUrl,
  facts,
  className,
}: {
  slug: string;
  renderDomain: string;
  /** The docs hub on the marketing site, which is a different host from the app. */
  docsUrl: string;
  facts: SetupFacts;
  className?: string;
}) {
  const keys = setupStorageKeys(slug);
  const dismissed = useFlag(keys.dismissed);
  const seenInbox = useFlag(keys.seenInbox);

  const progress = setupProgress(facts, { seenInbox: seenInbox === true });

  if (progress.canDismiss) {
    // Not known yet: render nothing rather than flash a checklist the person
    // already hid. Only reachable once a submission exists, so a brand-new
    // workspace always gets the checklist on the first paint.
    if (dismissed === null || dismissed) return null;
  }

  const base = `/app/${slug}`;
  const endpointId = facts.firstEndpointPublicId;
  const endpointHref = endpointId ? `${base}/endpoints/${endpointId}` : `${base}/endpoints`;
  const origin = `https://${slug}.${renderDomain}`;
  const hostedFormUrl = facts.firstHostedFormPublicId
    ? formPageUrl(origin, facts.firstHostedFormPublicId)
    : null;

  const content: Record<SetupStepId, { title: string; body: React.ReactNode }> = {
    endpoint: {
      title: "Create an endpoint",
      body: (
        <>
          <p>
            An endpoint is the web address your form sends its answers to. It only
            needs a name, and it starts emailing you about new submissions straight
            away.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Link href={`${base}/endpoints`} className={actionClass}>
              {facts.endpointCount > 0 ? "See your endpoints" : "Create an endpoint"}
            </Link>
          </div>
        </>
      ),
    },
    install: {
      title: "Put the form on your site",
      body: (
        <>
          <p>
            Copy the HTML snippet into your page, or change the action on a form you
            already have. Not keen on HTML? Build a form here and share its link or
            embed it.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
            {endpointId ? (
              <>
                <Link href={endpointHref} className={actionClass}>
                  Copy the HTML snippet
                </Link>
                <Link href={`${endpointHref}/builder`} className={textLinkClass}>
                  Build a hosted form
                </Link>
              </>
            ) : null}
            <a href={`${docsUrl}#put-it-on-your-site`} className={textLinkClass}>
              Guides for Webflow, Framer and WordPress
            </a>
          </div>
        </>
      ),
    },
    test: {
      title: "Send a test submission",
      body: endpointId ? (
        <>
          <p>
            {hostedFormUrl
              ? "Open your hosted form and fill it in, or paste this into a terminal. Either one lands in the inbox within seconds."
              : "Fill in the form on your site, or paste this into a terminal. Either one lands in the inbox within seconds."}
          </p>
          {hostedFormUrl ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a href={hostedFormUrl} target="_blank" rel="noopener noreferrer" className={actionClass}>
                Open the hosted form
                <span aria-hidden="true">&nbsp;↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          ) : null}
          {facts.submissionCount === 0 ? (
            <CopyBlock
              className="mt-4"
              label="Test with curl"
              code={[
                `curl -X POST ${endpointUrl(slug, renderDomain, endpointId)} \\`,
                `  -d "email=you@example.com" \\`,
                `  -d "message=Testing my form"`,
              ].join("\n")}
            />
          ) : null}
        </>
      ) : (
        <p>Create an endpoint first. Its page has a test you can paste into a terminal.</p>
      ),
    },
    inbox: {
      title: "See it in the inbox",
      body: (
        <>
          <p>
            Every submission is kept in the inbox with what was sent, where the
            visitor came from, and whether it looks like spam. You can export it all
            as CSV or JSON.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Link href={`${base}/submissions`} className={actionClass}>
              Open the inbox
            </Link>
          </div>
        </>
      ),
    },
    notify: {
      title: "Get notified",
      body: facts.mailConfigured ? (
        <>
          <p>
            {facts.endpointCount === 0
              ? "Every endpoint emails the person who created it about each new submission, from the moment it exists. There is nothing to set up."
              : facts.emailDestinationCount > 0
                ? "Each endpoint emails the person who created it about every new submission. Change who gets it, or pause it, on the endpoint’s destinations page."
                : "Email notifications are switched off for every endpoint, so nobody hears about a new submission. Add an email destination to turn them back on."}
          </p>
          {endpointId ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Link href={`${endpointHref}/destinations`} className={actionClass}>
                {facts.emailDestinationCount > 0 ? "Check who gets emailed" : "Add an email"}
              </Link>
            </div>
          ) : null}
        </>
      ) : (
        <p>
          Email sending is not switched on for this installation, so notification
          emails cannot go out. Submissions are still saved. Whoever runs this
          installation can turn email on; until then, a Slack or webhook destination
          can tell you instead.
        </p>
      ),
    },
    connect: {
      title: "Send leads to your other tools",
      body: (
        <>
          <p>
            Add a webhook for Zapier or your CRM, post to a Slack channel, or add a
            row to a Google Sheet for every submission.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
            {endpointId ? (
              <Link href={`${endpointHref}/destinations`} className={actionClass}>
                Add a destination
              </Link>
            ) : null}
            <a href={`${docsUrl}#send-leads-elsewhere`} className={textLinkClass}>
              How each one works
            </a>
          </div>
        </>
      ),
    },
  };

  return (
    <Panel className={className}>
      <PanelHeader
        title={progress.complete ? "You’re set up" : "Get your first submission"}
        description={
          progress.complete
            ? "Your form is live, submissions are arriving, and someone is told about each one."
            : `${progress.requiredDone} of ${progress.requiredTotal} steps done. Each one links to where it happens.`
        }
        action={
          progress.canDismiss ? (
            <button
              type="button"
              onClick={() => writeFlag(keys.dismissed)}
              className={actionClass}
            >
              Hide checklist
            </button>
          ) : null
        }
      />

      <ol className="divide-y divide-border">
        {progress.steps.map((step, index) => {
          const { title, body } = content[step.id];
          const current = step.id === progress.nextStepId;
          return (
            <li key={step.id} className="flex gap-3 px-5 py-4">
              {step.done ? (
                <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-human" />
              ) : (
                <Circle
                  aria-hidden="true"
                  className={`mt-0.5 size-5 shrink-0 ${current ? "text-foreground" : "text-border-control"}`}
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-base font-medium text-foreground">
                  <span className="sr-only">
                    {`Step ${index + 1}, ${step.done ? "done" : "not done"}: `}
                  </span>
                  {title}
                  {step.optional ? (
                    <span className="ml-2 font-mono text-label uppercase text-muted-foreground">
                      Optional
                    </span>
                  ) : null}
                </p>
                {/* Done steps collapse to their title, so what is left stands out. */}
                {step.done ? null : (
                  <div className="mt-1.5 max-w-[64ch] text-sm text-muted-foreground">{body}</div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

/**
 * Records, in this browser, that the inbox was opened. Rendered by the inbox
 * page; renders nothing itself.
 */
export function SetupInboxSeen({ slug }: { slug: string }) {
  useEffect(() => {
    writeFlag(setupStorageKeys(slug).seenInbox);
  }, [slug]);
  return null;
}
