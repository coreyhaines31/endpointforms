import type { Metadata } from "next";
import { PLAIN_TERMS } from "@/lib/plain-terms";
import Link from "next/link";

import { Container } from "@/components/container";
import { EmptyState, Panel, PanelBody, PanelHeader } from "@/components/app/panel";
import { DataTable, Td, Th } from "@/components/app/table";
import { RelativeTime } from "@/components/app/time";
import { VerdictChip } from "@/components/app/verdict-chip";
import { ProvenanceChip } from "@/components/provenance-chip";
import { DEMO_ORIGIN_COUNTS, demoSubmissions } from "@/lib/demo/workspace";
import { pageTitle } from "@/lib/site";
import { describeSource, summariseValues } from "@/lib/submission-values";
import { cn } from "@/lib/utils";
import type { OriginState } from "@/lib/workspaces/types";

const description =
  "A sample Endpoint Forms inbox: every submission stamped Human, Agent or Unverified, with its downstream verdict and where the traffic came from.";

export const metadata: Metadata = {
  title: pageTitle("Demo: the submissions inbox"),
  description,
  alternates: { canonical: "/demo/submissions" },
  openGraph: { title: "Endpoint Forms demo: the inbox", description, url: "/demo/submissions" },
};

const ORIGINS: OriginState[] = ["human", "agent", "unverified"];
const TOTAL = 412;
const AWAITING = 236;

export default async function DemoSubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ origin?: string | string[] }>;
}) {
  const { origin: raw } = await searchParams;
  const origin = ORIGINS.find((value) => value === raw) ?? null;

  const all = demoSubmissions(new Date());
  const rows = origin ? all.filter((row) => row.origin === origin) : all;

  return (
    <Container className="pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">Submissions</p>
      <h1 className="mt-4 text-h2">{AWAITING.toLocaleString("en-GB")} submissions awaiting verdict</h1>
      <p className="mt-3 max-w-[60ch] text-base text-muted-foreground">
        Out of {TOTAL.toLocaleString("en-GB")} in this workspace. A verdict is what happened to
        the lead: won, lost or disqualified. Each submission waits for one until your CRM or a
        CSV upload records it.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          form="demo-export"
          className="inline-flex h-10 items-center rounded-md border border-border-control px-4 text-sm font-medium text-foreground hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Export CSV
        </button>
        <button
          type="submit"
          form="demo-export"
          className="inline-flex h-10 items-center rounded-md border border-border-control px-4 text-sm font-medium text-foreground hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Export JSON
        </button>
        <form id="demo-export" />
        <p className="text-sm text-muted-foreground">
          Everything shown here, on every plan. Exports are never paywalled.
        </p>
      </div>

      <Panel className="mt-6">
        <PanelHeader title="Filter" description="By Origin stamp, which shows how each one arrived. The app also filters by endpoint, verdict, spam state, date and text." />
        <PanelBody>
          <ul className="flex flex-wrap gap-2">
            <li>
              <FilterLink href="/demo/submissions" active={origin === null}>
                All
              </FilterLink>
            </li>
            {ORIGINS.map((value) => (
              <li key={value}>
                <FilterLink href={`/demo/submissions?origin=${value}`} active={origin === value}>
                  <ProvenanceChip origin={value} />
                  <span className="font-mono tabular text-muted-foreground">
                    {DEMO_ORIGIN_COUNTS[value].toLocaleString("en-GB")}
                  </span>
                </FilterLink>
              </li>
            ))}
          </ul>
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title={`The ${rows.length} newest${origin ? ` stamped ${origin}` : ""}`}
          description="Newest first. Every row carries the stamp it arrived with; nothing here is re-scored after the fact. Open one to see why it got its stamp."
        />
        {rows.length === 0 ? (
          <EmptyState title="No submissions match that filter." />
        ) : (
          <DataTable
            caption="Submissions, newest first: when each arrived, what was submitted, its Origin stamp, its downstream verdict, where the traffic came from, and which endpoint took it."
            scrollLabel="Submissions"
            tableClassName="min-w-[62rem]"
          >
            <thead>
              <tr>
                <Th>Received</Th>
                <Th>Submitted</Th>
                <Th hint={PLAIN_TERMS.origin.short}>Origin</Th>
                <Th hint={PLAIN_TERMS.verdict.short}>Verdict</Th>
                <Th>Source</Th>
                <Th>Endpoint</Th>
              </tr>
            </thead>
            <tbody className="[&>tr:last-child>td]:border-b-0">
              {rows.map((row) => (
                <tr key={row.publicId} className="hover:bg-sunken">
                  <Td dim className="whitespace-nowrap">
                    <Link
                      href={`/demo/submissions/${row.publicId}`}
                      className="rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <RelativeTime value={row.submittedAt} />
                    </Link>
                  </Td>
                  <Td className="max-w-[26rem]">{summariseValues(row.values)}</Td>
                  <Td>
                    <ProvenanceChip origin={row.origin} />
                  </Td>
                  <Td>
                    <VerdictChip verdict={row.verdict} />
                  </Td>
                  <Td dim className="whitespace-nowrap">
                    {describeSource(row)}
                  </Td>
                  <Td dim className="whitespace-nowrap">
                    {row.endpointName}
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>
    </Container>
  );
}

function FilterLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        active
          ? "border-foreground font-medium text-foreground"
          : "border-border text-muted-foreground hover:border-border-control hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}
