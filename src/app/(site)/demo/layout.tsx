import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { DemoGuard } from "@/components/demo/demo-guard";
import { DemoNav } from "@/components/demo/demo-nav";
import { FREE_NOTE, SIGNUP_PATH } from "@/components/signup-cta";
import { DEMO_WORKSPACE_NAME } from "@/lib/demo/workspace";

/**
 * The live demo (#169): the app's own screens, filled with an in-memory sample
 * workspace from `src/lib/demo/workspace.ts`. No session, no database, and
 * nothing in here can write — see `DemoGuard`.
 *
 * Rendered per request because every timestamp is relative ("4 minutes ago")
 * and the sample data is anchored to now. There is no database read to pay for.
 */
export const dynamic = "force-dynamic";

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-signal-edge/40 bg-signal/10">
        <div className="mx-auto flex max-w-[90rem] flex-col gap-3 px-[5%] py-3 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <p className="text-sm text-foreground">
            <span className="font-mono text-label uppercase text-signal-ink">Live demo with sample data</span>
            <span className="mt-1 block text-muted-foreground sm:mt-0 sm:ml-3 sm:inline">
              The real app, read-only. Every name, company and number here is made up.
            </span>
          </p>
          <Link
            href={SIGNUP_PATH}
            prefetch={false}
            className="signal-fill inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-md pl-3.5 pr-3 text-sm font-medium transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:self-auto"
          >
            Start free
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <DemoGuard>
        <div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col lg:flex-row">
          <aside className="shrink-0 border-b border-border px-[5%] py-4 lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:w-[15.5rem] lg:border-r lg:border-b-0 lg:px-3">
            <div className="mb-3 hidden items-center gap-2 rounded-md border border-border px-2 py-1.5 text-sm font-medium text-foreground lg:flex">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded bg-muted font-mono text-[0.6875rem] font-medium uppercase"
              >
                F
              </span>
              <span className="min-w-0 truncate">{DEMO_WORKSPACE_NAME}</span>
            </div>
            <DemoNav />
            <div className="mt-6 hidden rounded-md border border-border p-3 lg:block">
              <p className="text-sm text-foreground">Your own workspace takes a minute.</p>
              <p className="mt-1 text-sm text-muted-foreground">{FREE_NOTE}</p>
              <Link
                href={SIGNUP_PATH}
                prefetch={false}
                data-demo-allow
                className="mt-3 inline-flex h-9 items-center rounded-md border border-border-control px-3 text-sm font-medium text-foreground hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Start free
              </Link>
            </div>
          </aside>
          <div className="min-w-0 flex-1 pb-16">{children}</div>
        </div>
      </DemoGuard>
    </div>
  );
}
