import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/container";
import { Panel, PanelBody, PanelHeader } from "@/components/app/panel";
import { RelativeTime } from "@/components/app/time";
import { YieldBreakdown, YieldPanel } from "@/components/app/yield-panel";
import { ProvenanceChip } from "@/components/provenance-chip";
import {
  DEMO_ENDPOINTS,
  DEMO_ORIGIN_COUNTS,
  DEMO_WORKSPACE_NAME,
  demoWorkspaceYield,
  demoYieldByEndpoint,
} from "@/lib/demo/workspace";
import { pageTitle } from "@/lib/site";

const description =
  "Click through the real Endpoint Forms app with sample data: a form builder, an inbox stamped Human, Agent or Unverified, destinations that report failures, and forms scored on closed deals. No signup.";

export const metadata: Metadata = {
  title: pageTitle("Live demo: the form builder with sample data"),
  description,
  alternates: { canonical: "/demo" },
  openGraph: {
    title: "Endpoint Forms live demo",
    description,
    url: "/demo",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Endpoint Forms live demo", description },
};

export default function DemoOverviewPage() {
  const now = new Date();
  const report = demoWorkspaceYield(now);
  const byEndpoint = demoYieldByEndpoint(now);
  const awaiting = DEMO_ENDPOINTS.reduce((total, endpoint) => total + endpoint.awaitingCount, 0);

  return (
    <Container className="pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">Workspace</p>
      <h1 className="mt-4 text-h2">{DEMO_WORKSPACE_NAME}</h1>
      <p className="mt-3 font-mono text-sm text-muted-foreground">demo.endpointforms.app</p>

      <p className="mt-6 max-w-[60ch] text-base text-muted-foreground">
        {awaiting.toLocaleString("en-GB")} submissions are awaiting a verdict (won, lost or disqualified).{" "}
        <Link
          href="/demo/submissions"
          className="rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Open the inbox
        </Link>
        .
      </p>

      <Panel className="mt-8">
        <PanelHeader
          title="How the last 90 days arrived"
          description="Every submission is stamped with the door it came through. Agent means it used the tool surface and said so. Human means a browser-shaped request, which is a heuristic, not proof."
        />
        <PanelBody>
          <ul className="flex flex-wrap gap-x-8 gap-y-4">
            {(["human", "agent", "unverified"] as const).map((origin) => (
              <li key={origin} className="flex items-center gap-3">
                <ProvenanceChip origin={origin} />
                <Link
                  href={`/demo/submissions?origin=${origin}`}
                  className="rounded-sm font-mono text-base tabular text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {DEMO_ORIGIN_COUNTS[origin].toLocaleString("en-GB")}
                </Link>
              </li>
            ))}
          </ul>
        </PanelBody>
      </Panel>

      <YieldPanel
        className="mt-6"
        report={report}
        description="What this workspace's submissions turned out to be worth. Shown beside the submission count, never instead of it — the gap between the two is the point."
      />

      <YieldBreakdown
        className="mt-6"
        groups={byEndpoint}
        title="Yield by endpoint"
        description="Which forms produce deals and which only produce fills. Both numbers are here, because a form can be excellent at one and useless at the other."
        keyLabel="Endpoint"
        href={(group) => (group.key === DEMO_ENDPOINTS[0].publicId ? "/demo/analytics" : null)}
      />

      <Panel className="mt-6">
        <PanelHeader
          title="Endpoints"
          description="What your forms post to. An endpoint works with no schema at all — you point an existing form at it and submissions arrive."
        />
        <ul className="divide-y divide-border">
          {DEMO_ENDPOINTS.map((endpoint, index) => (
            <li
              key={endpoint.publicId}
              className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-4"
            >
              {index === 0 ? (
                <Link
                  href="/demo/builder"
                  className="rounded-sm text-base text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {endpoint.name}
                </Link>
              ) : (
                <span className="text-base text-foreground">{endpoint.name}</span>
              )}
              <span className="text-sm text-muted-foreground">
                {endpoint.submissionCount.toLocaleString("en-GB")} submissions · last received{" "}
                <RelativeTime value={new Date(now.getTime() - endpoint.lastMinutesAgo * 60_000)} />
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </Container>
  );
}
