import type { Metadata } from "next";
import { PLAIN_TERMS } from "@/lib/plain-terms";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/container";
import { EmptyState, Panel, PanelBody, PanelHeader } from "@/components/app/panel";
import { OriginPanel } from "@/components/app/origin-panel";
import { Absent, DataTable, Fact, Td, Th } from "@/components/app/table";
import { AbsoluteTime, RelativeTime } from "@/components/app/time";
import { VerdictChip } from "@/components/app/verdict-chip";
import { ProvenanceChip } from "@/components/provenance-chip";
import { demoSubmission } from "@/lib/demo/workspace";
import { formatMoney, formatValue, isNoiseKey, orderedEntries } from "@/lib/submission-values";

export const metadata: Metadata = {
  title: "Demo: one submission, and why it got its stamp",
  description:
    "A sample submission in Endpoint Forms: every field, every signal behind its Origin stamp, its outcome, its attribution and each delivery attempt.",
  // One sample row out of fifteen; the inbox is the page worth indexing.
  robots: { index: false, follow: true },
};

export default async function DemoSubmissionPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  const submission = demoSubmission(publicId, new Date());
  if (!submission) notFound();

  const entries = orderedEntries(submission.values);
  const money = formatMoney(submission.verdictValue, submission.verdictCurrency);
  const attribution: [string, string | null][] = [
    ["utm_source", submission.utmSource],
    ["utm_medium", submission.utmMedium],
    ["utm_campaign", submission.utmCampaign],
    ...Object.entries(submission.clickIds).map(
      ([key, value]) => [key, formatValue(value)] as [string, string],
    ),
    ["referrer", submission.referrer],
  ];
  const hasAttribution = attribution.some(([, value]) => Boolean(value));

  return (
    <Container className="max-w-[60rem] pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">
        <Link
          href="/demo/submissions"
          className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Submissions
        </Link>
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-h2">
          <AbsoluteTime value={submission.submittedAt} />
        </h1>
        <ProvenanceChip origin={submission.origin} />
        <VerdictChip verdict={submission.verdict} />
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        <RelativeTime value={submission.submittedAt} /> · to {submission.endpointName} ·{" "}
        <span className="font-mono">{submission.publicId}</span>
      </p>

      <Panel className="mt-8">
        <PanelHeader
          title={entries.length === 1 ? "1 field" : `${entries.length} fields`}
          description="Exactly what was submitted, in the order it is most useful to read. Nothing is renamed and nothing is dropped."
        />
        <dl className="[&>div:last-child]:border-b-0">
          {entries.map(([key, value]) => (
            <Fact key={key} label={key}>
              {isNoiseKey(key) ? (
                <span className="text-muted-foreground">{formatValue(value)}</span>
              ) : (
                formatValue(value) || <Absent>empty</Absent>
              )}
            </Fact>
          ))}
        </dl>
      </Panel>

      <OriginPanel origin={submission.origin} reasons={submission.originReasons} />

      <Panel className="mt-6">
        <PanelHeader
          title="Outcome"
          subtitle={`Verdict. ${PLAIN_TERMS.verdict.long}`}
          description="What happened downstream. Until something says otherwise, a submission awaits a verdict — which is a real state, not a missing one."
        />
        <dl className="[&>div:last-child]:border-b-0">
          <Fact label="Verdict">
            <VerdictChip verdict={submission.verdict} />
          </Fact>
          <Fact label="Value">{money ?? <Absent>not recorded</Absent>}</Fact>
          <Fact label="Recorded">
            {submission.verdictAt ? <AbsoluteTime value={submission.verdictAt} /> : <Absent>not yet</Absent>}
          </Fact>
          <Fact label="Reported by">{submission.verdictSource ?? <Absent>nothing yet</Absent>}</Fact>
        </dl>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Attribution"
          description="Where the traffic came from, captured at submit rather than reconstructed later."
        />
        {hasAttribution ? (
          <dl className="[&>div:last-child]:border-b-0">
            {attribution.map(([key, value]) =>
              value ? (
                <Fact key={key} label={key} mono>
                  {value}
                </Fact>
              ) : null,
            )}
          </dl>
        ) : (
          <EmptyState title="No campaign parameters came with this one.">
            No UTMs, no click IDs, no referrer. That usually means someone typed the address,
            arrived from a bookmark, or came through a link that strips them — not that anything
            went wrong.
          </EmptyState>
        )}
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Raw body"
          description="Byte for byte what arrived. When someone says the data is wrong, this is the thing that settles it."
        />
        <PanelBody>
          <p className="font-mono text-label uppercase text-muted-foreground">
            {submission.rawContentType}
          </p>
          <pre
            tabIndex={0}
            role="region"
            aria-label="Raw request body"
            className="mt-3 max-h-96 overflow-auto rounded-md border border-border bg-sunken px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <code className="font-mono text-sm break-words whitespace-pre-wrap text-foreground">
              {submission.rawBody}
            </code>
          </pre>
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Delivery"
          description="Every attempt to hand this submission on, and what came back."
        />
        <DataTable
          caption="Delivery attempts for this submission: the destination, the attempt number, its status, and the response."
          scrollLabel="Delivery attempts"
          tableClassName="min-w-[40rem]"
        >
          <thead>
            <tr>
              <Th>Destination</Th>
              <Th numeric>Attempt</Th>
              <Th>Status</Th>
              <Th>Response</Th>
              <Th>When</Th>
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {submission.deliveries.map((delivery) => (
              <tr key={delivery.id}>
                <Td>
                  {delivery.destinationName}
                  <span className="ml-2 font-mono text-label uppercase text-muted-foreground">
                    {delivery.destinationKind}
                  </span>
                </Td>
                <Td numeric>{delivery.attempt}</Td>
                <Td dim={delivery.status === "pending"}>{delivery.status}</Td>
                <Td dim>{delivery.responseStatus ?? delivery.error}</Td>
                <Td dim>
                  <RelativeTime value={delivery.completedAt ?? delivery.createdAt} />
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader title="Record" />
        <dl className="[&>div:last-child]:border-b-0">
          <Fact label="Submission ID" mono>
            {submission.publicId}
          </Fact>
          <Fact label="Submitted at" mono>
            {submission.submittedAt.toISOString()}
          </Fact>
          <Fact label="Schema version" mono>
            {submission.schemaVersionId ?? <Absent>none — the endpoint had no schema</Absent>}
          </Fact>
          <Fact label="User agent">{submission.userAgent}</Fact>
          <Fact label="IP" mono>
            {submission.ipHash}
            <span className="ml-2 font-mono text-label uppercase text-muted-foreground">hashed</span>
          </Fact>
        </dl>
      </Panel>
    </Container>
  );
}
