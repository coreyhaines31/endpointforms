"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";

import { HONEYPOT_FIELD, HONEYPOT_LABEL, honeypotInputProps } from "@/lib/spam/honeypot";
import { SUPPORT_TOPICS } from "@/lib/support";

/**
 * The /support contact form, posting to one of our own endpoints.
 *
 * A plain HTML form on purpose: it is the same thing the docs tell customers
 * to build, it works with JavaScript off, and the endpoint answers a browser
 * post with a redirect. `_redirect` brings the visitor back here with
 * `?sent=1`, which this component reads to say the request went through.
 *
 * The redirect target is the page's own origin, filled in after hydration.
 * The ingest route only follows a redirect to the host the post came from, so
 * a hard-coded apex would send a visitor on `www.` to the generic thank-you
 * page instead of back here.
 */

const fieldClass =
  "mt-2 w-full min-w-0 rounded-md border border-border-control bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const labelClass = "block text-sm font-medium text-foreground";

function subscribe() {
  return () => {};
}

function wasSent(): boolean {
  return new URLSearchParams(window.location.search).get("sent") === "1";
}

export function SupportForm({ action, siteUrl }: { action: string; siteUrl: string }) {
  const sent = useSyncExternalStore(subscribe, wasSent, () => false);
  const id = useId();
  const redirectRef = useRef<HTMLInputElement>(null);
  const pageRef = useRef<HTMLInputElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const back = new URL("/support", window.location.origin);
    back.searchParams.set("sent", "1");
    back.hash = "contact";
    if (redirectRef.current) redirectRef.current.value = back.toString();
    if (pageRef.current) pageRef.current.value = window.location.href;
  }, []);

  useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);

  if (sent) {
    return (
      <div
        ref={sentRef}
        tabIndex={-1}
        role="status"
        className="max-w-xl rounded-lg border border-border bg-card p-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:p-8"
      >
        <p className="font-mono text-label uppercase text-signal-ink">Sent</p>
        <p className="mt-3 text-base text-foreground">
          Thanks, we have your message. We reply by email to the address you gave.
        </p>
      </div>
    );
  }

  const fallbackRedirect = `${siteUrl.replace(/\/+$/, "")}/support?sent=1#contact`;
  const honeypot = honeypotInputProps(HONEYPOT_FIELD);

  return (
    <form action={action} method="POST" className="grid max-w-xl gap-5">
      <input ref={redirectRef} type="hidden" name="_redirect" defaultValue={fallbackRedirect} />
      <input ref={pageRef} type="hidden" name="_page_url" defaultValue="" />

      {/* The decoy the docs tell customers to add (`/docs/spam-protection`). */}
      <div style={honeypot.style}>
        <label htmlFor={`${id}-hp`}>{HONEYPOT_LABEL}</label>
        <input
          type="text"
          id={`${id}-hp`}
          name={honeypot.name}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-name`} className={labelClass}>
            Your name
          </label>
          <input id={`${id}-name`} name="name" type="text" autoComplete="name" className={`${fieldClass} h-11`} />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className={labelClass}>
            Email
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@company.com"
            className={`${fieldClass} h-11`}
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-topic`} className={labelClass}>
            What is it about?
          </label>
          <select id={`${id}-topic`} name="topic" className={`${fieldClass} h-11`} defaultValue={SUPPORT_TOPICS[0]}>
            {SUPPORT_TOPICS.map((topic) => (
              <option key={topic}>{topic}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-workspace`} className={labelClass}>
            Workspace URL <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id={`${id}-workspace`}
            name="workspace"
            type="text"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="acme.endpointforms.app"
            className={`${fieldClass} h-11`}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-message`} className={labelClass}>
          How can we help?
        </label>
        <textarea
          id={`${id}-message`}
          name="message"
          required
          rows={6}
          placeholder="What you expected, what happened instead, and the page your form is on."
          className={`${fieldClass} py-2.5`}
        />
        <p className="mt-2 text-sm text-muted-foreground">
          Please do not include passwords or API keys.
        </p>
      </div>

      <div>
        <button
          type="submit"
          className="signal-fill inline-flex h-11 items-center justify-center gap-1.5 rounded-md pl-4 pr-3 text-base font-medium transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Send message
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
