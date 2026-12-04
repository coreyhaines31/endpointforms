import type { Metadata } from "next";

import { Container } from "@/components/container";
import { HindsightPanel } from "@/components/app/hindsight-panel";
import { YieldBreakdown, YieldPanel } from "@/components/app/yield-panel";
import {
  DEMO_PRIMARY_ENDPOINT,
  demoEndpointYield,
  demoSplitTest,
  demoYieldByOrigin,
  demoYieldBySource,
} from "@/lib/demo/workspace";
import { pageTitle } from "@/lib/site";

const description =
  "Form analytics scored on leads that closed: sample Yield by endpoint, traffic source and Origin stamp, and a split test ranked on won deals beside completion rate.";

export const metadata: Metadata = {
  title: pageTitle("Demo: form analytics and lead outcomes"),
  description,
  alternates: { canonical: "/demo/analytics" },
  openGraph: { title: "Endpoint Forms demo: analytics and outcomes", description, url: "/demo/analytics" },
};

export default function DemoAnalyticsPage() {
  const now = new Date();
  const endpoint = DEMO_PRIMARY_ENDPOINT;

  return (
    <Container className="max-w-[60rem] pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">
        Endpoints / {endpoint.name}
      </p>
      <h1 className="mt-4 text-h2">Analytics and outcomes</h1>
      <p className="mt-3 max-w-[64ch] text-base text-muted-foreground">
        Your CRM posts back what each lead became — won, lost or disqualified, with a value —
        and every number below is computed from those outcomes, beside the submission count
        every other form builder stops at.
      </p>

      <YieldPanel className="mt-8" report={demoEndpointYield(endpoint.publicId, now)} />

      <YieldBreakdown
        className="mt-6"
        groups={demoYieldBySource(now)}
        title="Yield by traffic source"
        description="The source that sends the most fills is not the one that sends the most revenue. Both columns are here so you can see which is which."
        keyLabel="utm_source"
      />

      <YieldBreakdown
        className="mt-6"
        groups={demoYieldByOrigin(now)}
        title="Yield by Origin stamp"
        description="What Human, Agent and Unverified submissions turned out to be worth, workspace-wide."
        keyLabel="Origin"
      />

      <HindsightPanel className="mt-6" report={demoSplitTest(now)} />
    </Container>
  );
}
