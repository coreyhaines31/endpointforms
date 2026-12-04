import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/container";
import { Panel, PanelBody, PanelHeader } from "@/components/app/panel";
import { DeliveryStatusChip } from "@/components/app/delivery-log";
import { HealthChip, HealthLine } from "@/components/app/destinations-health";
import { DataTable, Td, Th } from "@/components/app/table";
import { RelativeTime } from "@/components/app/time";
import {
  DEMO_FAILED_DELIVERY,
  DEMO_KIND_LABELS,
  DEMO_PRIMARY_ENDPOINT,
  demoDeliveryLog,
  demoDestinations,
} from "@/lib/demo/workspace";
import { DEFAULT_NOTIFICATION_BLURB } from "@/lib/destinations/notify";
import { pageTitle } from "@/lib/site";

const description =
  "See destination health in Endpoint Forms with sample data: a webhook delivery that failed with a 503, was flagged, and was retried until it landed. Nothing is lost quietly.";

export const metadata: Metadata = {
  title: pageTitle("Demo: destinations that report failures"),
  description,
  alternates: { canonical: "/demo/destinations" },
  openGraph: { title: "Endpoint Forms demo: destination health", description, url: "/demo/destinations" },
};

export default function DemoDestinationsPage() {
  const now = new Date();
  const rows = demoDestinations(now);
  const failure = demoDeliveryLog(DEMO_FAILED_DELIVERY.destinationId, now).filter(
    (attempt) => attempt.submissionPublicId === DEMO_FAILED_DELIVERY.submissionPublicId,
  );

  return (
    <Container className="max-w-[60rem] pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">
        Endpoints / {DEMO_PRIMARY_ENDPOINT.name}
      </p>
      <h1 className="mt-4 text-h2">Destinations</h1>
      <p className="mt-3 max-w-[64ch] text-base text-muted-foreground">
        Every submission to this endpoint is stored first and delivered second, so a
        destination that breaks costs you a delivery and never a lead. When one stops working,
        this page says so.
      </p>

      <Panel className="mt-8">
        <PanelHeader
          title="Flagged, then retried"
          description="The CRM's server returned a 503 for one lead. The failure was logged with what we sent and what came back, and the retry a minute later delivered it. Nothing was dropped and nobody had to notice by luck."
          action={
            <Link
              href="/demo/destinations/dst_crm"
              className="shrink-0 rounded-md border border-border-control px-2.5 py-1.5 text-sm font-medium text-foreground hover:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Open the delivery log
            </Link>
          }
        />
        <DataTable
          caption="The two attempts for the delivery that failed and was retried."
          scrollLabel="Retried delivery"
          tableClassName="min-w-[40rem]"
        >
          <thead>
            <tr>
              <Th>When</Th>
              <Th numeric>Attempt</Th>
              <Th>Result</Th>
              <Th>What happened</Th>
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {[...failure].reverse().map((attempt) => (
              <tr key={attempt.id}>
                <Td dim className="whitespace-nowrap">
                  <RelativeTime value={attempt.createdAt} />
                </Td>
                <Td numeric dim>
                  {attempt.attempt}
                </Td>
                <Td>
                  <DeliveryStatusChip attempt={attempt} />
                </Td>
                <Td dim className="max-w-[26rem]">
                  {attempt.error ?? `Accepted with ${attempt.responseStatus}. Delivered on the retry.`}
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Where it goes"
          description={`${rows.length} destinations. Each one gets every submission, independently — one failing does not hold up another.`}
        />
        <DataTable
          caption="Every destination on this endpoint, with whether it is currently delivering."
          scrollLabel="Destinations"
          tableClassName="min-w-[46rem]"
        >
          <thead>
            <tr>
              <Th>Name</Th>
              <Th>Kind</Th>
              <Th>Where</Th>
              <Th>Health</Th>
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {rows.map((row) => (
              <tr key={row.id}>
                <Td>
                  <Link
                    href={`/demo/destinations/${row.id}`}
                    className="rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {row.name}
                  </Link>
                  {row.defaultNotification ? (
                    <span className="ml-2 font-mono text-label uppercase text-muted-foreground">default</span>
                  ) : null}
                </Td>
                <Td dim>{DEMO_KIND_LABELS[row.kind] ?? row.kind}</Td>
                <Td dim className="max-w-[22rem] truncate font-mono">
                  {row.config.summary[0]?.value ?? "—"}
                </Td>
                <Td>
                  <HealthChip state={row.health.state} />
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
        <PanelBody className="border-t border-border pt-4 text-sm text-muted-foreground">
          <span className="font-mono text-label uppercase">Default</span> — {DEFAULT_NOTIFICATION_BLURB}
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="What each one is doing"
          description="The last thing that actually happened, with a timestamp on it. Never “everything is fine”."
        />
        <PanelBody className="grid gap-4">
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex flex-col gap-2 border-b border-border pb-4 last:border-b-0 last:pb-0 sm:flex-row sm:items-baseline sm:gap-5"
            >
              <div className="flex shrink-0 items-center gap-3 sm:w-56">
                <HealthChip state={row.health.state} />
              </div>
              <p className="min-w-0 max-w-[62ch] text-sm text-muted-foreground">
                <Link
                  href={`/demo/destinations/${row.id}`}
                  className="rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {row.name}
                </Link>{" "}
                — <HealthLine health={row.health} />
              </p>
            </div>
          ))}
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="When it does not recover"
          description="Three failures in a row turns a destination red and puts a banner on this page and the endpoint page. A delivery that runs out of retries stops, stays in the log, and can be sent again by hand once the other end is fixed."
        />
        <PanelBody className="flex flex-wrap gap-2">
          <HealthChip state="degraded" />
          <HealthChip state="failing" />
          <HealthChip state="disconnected" />
          <HealthChip state="paused" />
          <HealthChip state="untested" />
        </PanelBody>
      </Panel>
    </Container>
  );
}
