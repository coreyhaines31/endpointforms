"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { SIGNUP_PATH } from "@/components/signup-cta";

/**
 * Makes everything inside it read-only (#169).
 *
 * The demo renders the app's real components, and some of them carry forms
 * bound to real Server Actions — Publish, Send a test, Redeliver, Pause. Those
 * actions already refuse a visitor with no session, and the demo workspace's
 * slug is reserved so nobody can own it, but the demo must not even make the
 * request. So every submit inside this boundary is cancelled in the capture
 * phase, before React's form-action handling sees it (React skips an action
 * whose event is already `defaultPrevented`), and a link that would leave the
 * demo for the app is caught the same way. Both open the prompt instead.
 *
 * Editing state in the browser — typing in the builder, opening a delivery —
 * is untouched: it never leaves the page.
 */
export function DemoGuard({ children }: { children: React.ReactNode }) {
  const [prompt, setPrompt] = useState<string | null>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (prompt === null) return;
    close.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPrompt(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [prompt]);

  function onSubmitCapture(event: React.FormEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const label = submitter?.textContent?.trim();
    setPrompt(label ? `“${label}”` : "That");
  }

  function onClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    const anchor = (event.target as HTMLElement).closest("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (anchor.dataset.demoAllow !== undefined) return;
    const href = anchor.getAttribute("href") ?? "";
    if (href.startsWith("#") || href === "/demo" || href.startsWith("/demo/") || href.startsWith("/demo?")) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setPrompt(`“${anchor.textContent?.trim() || "That link"}”`);
  }

  return (
    <div onSubmitCapture={onSubmitCapture} onClickCapture={onClickCapture}>
      {children}

      {prompt !== null ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="demo-prompt-title"
          className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-md rounded-lg border border-border-control bg-popover p-5 shadow-lg sm:inset-x-auto sm:right-5 sm:bottom-5"
        >
          <div className="flex items-start justify-between gap-4">
            <p id="demo-prompt-title" className="font-mono text-label uppercase text-muted-foreground">
              Live demo · sample data
            </p>
            <button
              ref={close}
              type="button"
              onClick={() => setPrompt(null)}
              className="-m-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <X className="size-4" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </button>
          </div>
          <p className="mt-2 text-base text-foreground">
            This is a demo. Start free to do this for real.
          </p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {prompt} would save, send or connect something, so it is switched off here.
            Nothing in this demo is stored, emailed or delivered.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={SIGNUP_PATH}
              prefetch={false}
              data-demo-allow
              className="signal-fill inline-flex h-10 items-center rounded-md px-4 text-sm font-medium transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Start free
            </Link>
            <button
              type="button"
              onClick={() => setPrompt(null)}
              className="inline-flex h-10 items-center rounded-md border border-border-control px-4 text-sm font-medium text-foreground hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Keep exploring
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
