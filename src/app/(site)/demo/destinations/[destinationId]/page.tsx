import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/container";
import { Panel, PanelBody, PanelHeader } from "@/components/app/panel";
import { DeliveryStatusChip, Exchange } from "@/components/app/delivery-log";
import {
  EditDestinationForm,
  PauseDestinationForm,
  TestDeliveryForm,
} from "@/components/app/destinations-forms";
import { HealthChip, HealthLine } from "@/components/app/destinations-health";
import { Absent, DataTable, Fact, Td, Th } from "@/components/app/table";
import { AbsoluteTime, RelativeTime } from "@/components/app/time";
import {
  DEMO_KIND_LABELS,
  DEMO_PRIMARY_ENDPOINT,
  DEMO_SLUG,
  demoDeliveryLog,
  demoDestination,
} from "@/lib/demo/workspace";

export const metadata: Metadata = {
  title: "Demo: a destination's delivery log",
  description:
    "Every delivery attempt to a sample destination in Endpoint Forms, with what was sent, what came back, and what happened next.",
  robots: { index: false, follow: true },
};

export default async function DemoDestinationPage({
  params,
}: {
  params: Promise<{ destinationId: string }>;
}) {
  const { destinationId } = await params;
  const now = new Date();
  const destination = demoDestination(destinationId, now);
  if (!destination) notFound();

  const attempts = demoDeliveryLog(destination.id, now);
  const endpoint = DEMO_PRIMARY_ENDPOINT;

  return (
    <Container className="max-w-[60rem] pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">
        {endpoint.name}
        {" / "}
        <Link
          href="/demo/destinations"
          className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Destinations
        </Link>
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="text-h2">{destination.name}</h1>
        <HealthChip state={destination.health.state} />
      </div>
      <p className="mt-3 max-w-[64ch] text-sm text-muted-foreground">
        {DEMO_KIND_LABELS[destination.kind] ?? destination.kind} ·{" "}
        <HealthLine health={destination.health} />
      </p>

      <Panel className="mt-8">
        <PanelHeader
          title="Settings"
          description="What is stored, minus anything that is a credential. Secrets are shown once when they are created and never read back."
        />
        <dl>
          {destination.config.summary.map((entry) => (
            <Fact key={entry.label} label={entry.label} mono>
              {entry.value}
            </Fact>
          ))}
          <Fact label="Added">
            <AbsoluteTime value={destination.createdAt} />
          </Fact>
        </dl>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Prove it works"
          description="Sends a sample payload in exactly the shape a real submission takes, and shows you the response it actually got — status code and body, not a green tick."
        />
        <PanelBody>
          <TestDeliveryForm slug={DEMO_SLUG} endpointPublicId={endpoint.publicId} destinationId={destination.id} />
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Delivery log"
          description="Every attempt, newest first. Retries append rather than overwrite, so the failure that explains an outage is still here after it recovers."
        />
        <DataTable
          caption="Every delivery attempt to this destination, with the status, the response code and what happens next."
          scrollLabel="Delivery log"
          tableClassName="min-w-[52rem]"
        >
          <thead>
            <tr>
              <Th>When</Th>
              <Th>Submission</Th>
              <Th numeric>Attempt</Th>
              <Th>Result</Th>
              <Th>What happened</Th>
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>td]:border-b-0">
            {attempts.map((attempt) => (
              <tr key={attempt.id}>
                <Td dim>
                  <RelativeTime value={attempt.createdAt} />
                </Td>
                <Td dim className="font-mono">
                  {attempt.submissionPublicId ? (
                    <Link
                      href={`/demo/submissions/${attempt.submissionPublicId}`}
                      className="rounded-sm text-foreground underline decoration-border-control underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {attempt.submissionPublicId}
                    </Link>
                  ) : (
                    <Absent>removed</Absent>
                  )}
                </Td>
                <Td numeric dim>
                  {attempt.attempt}
                </Td>
                <Td>
                  <DeliveryStatusChip attempt={attempt} />
                </Td>
                <Td dim className="max-w-[26rem]">
                  {attempt.error ?? (
                    <span className="text-muted-foreground">
                      Accepted{attempt.responseStatus ? ` with ${attempt.responseStatus}` : ""}.
                    </span>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="The exchange"
          description="Both halves of the most recent attempts, kept verbatim. When someone says the data was wrong, this is the only thing that settles it."
        />
        <PanelBody className="grid gap-6">
          {attempts.slice(0, 5).map((attempt) => (
            <Exchange
              key={attempt.id}
              attempt={attempt}
              slug={DEMO_SLUG}
              endpointPublicId={endpoint.publicId}
              destinationId={destination.id}
            />
          ))}
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Edit"
          description="Changing the URL or the recipients takes effect on the next submission. Nothing that has already been delivered is re-sent."
        />
        <PanelBody>
          <EditDestinationForm
            slug={DEMO_SLUG}
            endpointPublicId={endpoint.publicId}
            destinationId={destination.id}
            kind={destination.kind}
            name={destination.name}
            config={destination.config}
          />
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Pause"
          description="Stops deliveries without losing anything. Submissions keep arriving and keep being stored — you can send them here by hand from the log once it is fixed."
        />
        <PanelBody>
          <PauseDestinationForm
            slug={DEMO_SLUG}
            endpointPublicId={endpoint.publicId}
            destinationId={destination.id}
            enabled={destination.enabled}
          />
        </PanelBody>
      </Panel>
    </Container>
  );
}
