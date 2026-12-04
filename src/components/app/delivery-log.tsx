import { RedeliverForm } from "@/components/app/destinations-forms";
import { RelativeTime } from "@/components/app/time";
import { HEADER_SIGNATURE, HEADER_TIMESTAMP } from "@/lib/destinations/signature";
import type { DeliveryLogRow } from "@/lib/destinations/types";

/** succeeded · failed · pending, with a glyph so colour is not carrying it alone. */
export function DeliveryStatusChip({ attempt }: { attempt: DeliveryLogRow }) {
  const styles = {
    succeeded: "border-signal-edge/40 bg-signal/15 text-signal-ink",
    failed: "border-destructive/40 bg-destructive-surface text-destructive",
    pending: "border-border text-muted-foreground",
  } as const;

  const glyphs = {
    succeeded: <path d="M1 5.4 3.8 8.2 9 1.8" fill="none" stroke="currentColor" strokeWidth="1.8" />,
    failed: <path d="M1.6 1.6 8.4 8.4M8.4 1.6 1.6 8.4" fill="none" stroke="currentColor" strokeWidth="1.8" />,
    pending: <circle cx="5" cy="5" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.6" />,
  } as const;

  const label =
    attempt.status === "succeeded"
      ? attempt.responseStatus
        ? `${attempt.responseStatus}`
        : "OK"
      : attempt.status === "failed"
        ? attempt.responseStatus
          ? `${attempt.responseStatus}`
          : "No reply"
        : "Pending";

  return (
    <span
      // Not cn(): twMerge reads `text-label` as a colour and drops it beside
      // `text-destructive`. Same caveat as verdict-chip.tsx.
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-label uppercase ${styles[attempt.status]}`}
    >
      <svg viewBox="0 0 10 10" className="size-2.5 shrink-0" aria-hidden="true">
        {glyphs[attempt.status]}
      </svg>
      {label}
    </span>
  );
}

/**
 * One attempt, opened up.
 *
 * A `<details>` rather than a scripted disclosure — it works before hydration
 * and is keyboard-reachable for free, the same trade `nav.tsx` makes for the
 * workspace switcher. Failed attempts start open, because the reason someone is
 * on this page is that something failed.
 */
export function Exchange({
  attempt,
  slug,
  endpointPublicId,
  destinationId,
}: {
  attempt: DeliveryLogRow;
  slug: string;
  endpointPublicId: string;
  destinationId: string;
}) {
  const headers = (attempt.requestHeaders ?? {}) as Record<string, unknown>;
  const interesting = [
    HEADER_SIGNATURE,
    HEADER_TIMESTAMP,
    "content-type",
    "to",
    "subject",
    "spreadsheet",
    "sheet",
  ]
    .map((name) => [name, headers[name]] as const)
    .filter(([, value]) => typeof value === "string" && value !== "");

  return (
    <details open={attempt.status === "failed"} className="min-w-0">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 rounded-md border border-border bg-sunken px-4 py-3 hover:border-border-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <DeliveryStatusChip attempt={attempt} />
        <span className="font-mono text-sm text-muted-foreground">
          attempt {attempt.attempt}
        </span>
        <span className="text-sm text-muted-foreground">
          <RelativeTime value={attempt.createdAt} />
        </span>
        {attempt.nextRetryAt ? (
          <span className="text-sm text-muted-foreground">
            · retrying <RelativeTime value={attempt.nextRetryAt} />
          </span>
        ) : null}
      </summary>

      <div className="mt-3 grid gap-4 rounded-md border border-border px-4 py-4">
        {attempt.error ? (
          <p className="max-w-[70ch] text-sm text-foreground">{attempt.error}</p>
        ) : null}

        {interesting.length > 0 ? (
          <div>
            <p className="font-mono text-label uppercase text-muted-foreground">
              Request headers
            </p>
            <dl className="mt-2 grid gap-1">
              {interesting.map(([name, value]) => (
                <div key={name} className="flex min-w-0 flex-wrap gap-x-3 text-sm">
                  <dt className="shrink-0 font-mono text-muted-foreground">{name}</dt>
                  <dd className="min-w-0 break-all font-mono text-foreground">
                    {String(value)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}

        <Body label="What we sent" value={attempt.requestBody} />
        <Body
          label={
            attempt.responseStatus === null
              ? "What came back"
              : `What came back (${attempt.responseStatus})`
          }
          value={attempt.responseBody}
        />

        {attempt.submissionPublicId ? (
          <RedeliverForm
            slug={slug}
            endpointPublicId={endpointPublicId}
            destinationId={destinationId}
            submissionPublicId={attempt.submissionPublicId}
          />
        ) : null}
      </div>
    </details>
  );
}

function Body({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-label uppercase text-muted-foreground">{label}</p>
      {value === null ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Nothing — the request never left, or the response had no body.
        </p>
      ) : (
        <pre
          tabIndex={0}
          role="region"
          aria-label={label}
          className="mt-2 max-h-64 overflow-auto rounded-md border border-border bg-sunken px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <code className="font-mono text-sm whitespace-pre-wrap break-words text-foreground">
            {value}
          </code>
        </pre>
      )}
    </div>
  );
}
