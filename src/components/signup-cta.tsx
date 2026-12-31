import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { GITHUB_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

export const SIGNUP_PATH = "/signup";

/*
 * Links to `/signup` and `/login` pass `prefetch={false}`. On the marketing
 * host both paths 308 to the app host (`src/lib/hosts.ts`), and Next's
 * prefetch follows that redirect cross-origin and fails CORS, logging an error
 * on every page. A click is a full navigation to another host either way, so
 * the prefetch never had anything to offer.
 */

/** The line under every sign-up button. One place, so the price never drifts. */
export const FREE_NOTE = "Free while we’re early. No card, no submission caps.";

type SignupCtaProps = {
  className?: string;
  /** Rendered above the button. Keep it to one line. */
  note?: string;
  /** Show the self-host link next to the button. */
  selfHost?: boolean;
  /** Show the live demo link next to the button (#169). */
  demo?: boolean;
};

/**
 * The call to action that replaced the waitlist when hosted sign-ups opened
 * (#156). A link, not a form: `/signup` is a real page on the app host.
 */
export function SignupCta({ className, note, selfHost = true, demo = false }: SignupCtaProps) {
  return (
    <div className={cn("max-w-xl", className)}>
      {note ? (
        <p className="mb-3 font-mono text-label uppercase text-muted-foreground">{note}</p>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link
          href={SIGNUP_PATH}
          prefetch={false}
          className="signal-fill inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md pl-4 pr-3 text-base font-medium transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Start free
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        {demo ? (
          <Link
            href="/demo"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-md border border-border-control px-4 text-base font-medium text-foreground transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            See the live demo
          </Link>
        ) : null}
        {selfHost ? (
          <a
            href={GITHUB_URL}
            rel="noreferrer"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-md border border-border-control px-4 text-base font-medium text-foreground transition-colors hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Self-host it
          </a>
        ) : null}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{FREE_NOTE}</p>
    </div>
  );
}
