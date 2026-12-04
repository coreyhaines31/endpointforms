import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/container";
import { EmptyState, Panel, PanelBody, PanelHeader } from "@/components/app/panel";
import {
  DeleteDestinationForm,
  EditDestinationForm,
  PauseDestinationForm,
  ReconnectGoogleSheetsForm,
  TestDeliveryForm,
} from "@/components/app/destinations-forms";
import { DeliveryStatusChip, Exchange } from "@/components/app/delivery-log";
import { HealthChip, HealthLine } from "@/components/app/destinations-health";
import { GoogleConnectNotice } from "@/components/app/google-connect-notice";
import { Absent, DataTable, Fact, Td, Th } from "@/components/app/table";
import { AbsoluteTime, RelativeTime } from "@/components/app/time";
import { ADAPTER_OPTIONS } from "@/lib/destinations/adapters/index";
import { isMailConfigured } from "@/lib/destinations/mail";
import {
  DEFAULT_NOTIFICATION_BLURB,
  DEFAULT_NOTIFICATION_UNSENDABLE,
} from "@/lib/destinations/notify";
import { getDestination, listDeliveryAttempts } from "@/lib/destinations/store";
import { getEndpointByPublicId } from "@/lib/workspaces/endpoints";
import { requireWorkspace } from "@/lib/workspaces/server";

/**
 * One destination, and every attempt ever made against it.
 *
 * The delivery log is the point of this screen. `docs/00`'s best "what would
 * you pay for" quote asks for integrations that **fail loudly**, and the
 * loudness has to be legible: what we sent, what came back, what the status
 * code was, and what happens next. An attempt row without its response is a log
 * line nobody can act on, so both sides of the exchange are retained and both
 * are shown.
 */
export default async function DestinationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; publicId: string; destinationId: string }>;
  searchParams: Promise<{ google?: string | string[] }>;
}) {
  const { slug, publicId, destinationId } = await params;
  const { google } = await searchParams;
  const { workspace } = await requireWorkspace(slug);

  const endpoint = await getEndpointByPublicId(workspace.id, publicId);
  if (!endpoint) notFound();

  const destination = await getDestination(workspace.id, endpoint.publicId, destinationId);
  if (!destination) notFound();

  const attempts = await listDeliveryAttempts(workspace.id, destination.id);
  const base = `/app/${workspace.slug}/endpoints/${endpoint.publicId}`;
  const kindLabel =
    ADAPTER_OPTIONS.find((option) => option.kind === destination.kind)?.label ??
    destination.kind;
  const isSheets = destination.kind === "google_sheets";

  return (
    <Container className="max-w-[60rem] pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">
        <Link
          href={base}
          className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {endpoint.name}
        </Link>
        {" / "}
        <Link
          href={`${base}/destinations`}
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
        {kindLabel} · <HealthLine health={destination.health} />
      </p>

      {/* #64. Where this row came from, if the customer did not make it. */}
      {destination.defaultNotification ? (
        <p className="mt-2 max-w-[64ch] text-sm text-muted-foreground">
          {DEFAULT_NOTIFICATION_BLURB}
        </p>
      ) : null}

      {/* Said before the first failure rather than after it. An unset
          POSTSHIBA_API_KEY is a deployment fact — the hosted product supplies
          sending, a self-hoster brings their own key — and finding that out
          from a delivery log is finding it out too late. */}
      {destination.kind === "email" && !isMailConfigured() ? (
        <p
          role="status"
          className="mt-4 max-w-[68ch] rounded-lg border border-bot-edge bg-bot-surface px-5 py-4 text-sm text-foreground"
        >
          {DEFAULT_NOTIFICATION_UNSENDABLE}
        </p>
      ) : null}

      <GoogleConnectNotice className="mt-4" result={google} />

      {/* #67. The one fix for a revoked grant, put where the red chip is rather
          than at the bottom of the page under "Edit". */}
      {isSheets && destination.health.state === "disconnected" ? (
        <Panel className="mt-8 border-destructive/40">
          <PanelHeader
            title="Reconnect to start delivering again"
            description={`Google no longer accepts the connection${destination.config.sheet?.account ? ` made as ${destination.config.sheet.account}` : ""}. Nothing reaches the spreadsheet until it is reconnected; every submission is still stored, and the ones that missed it are in the log below.`}
          />
          <PanelBody>
            <ReconnectGoogleSheetsForm
              slug={workspace.slug}
              endpointPublicId={endpoint.publicId}
              destinationId={destination.id}
              urgent
            />
          </PanelBody>
        </Panel>
      ) : null}

      <Panel className="mt-8">
        <PanelHeader
          title="Settings"
          description="What is stored, minus anything that is a credential. Secrets are shown once when they are created and never read back."
        />
        <dl>
          {destination.config.summary.map((entry) => (
            <Fact key={entry.label} label={entry.label} mono>
              {entry.value === "not set" ? <Absent>not set</Absent> : entry.value}
            </Fact>
          ))}
          <Fact label="Added">
            <AbsoluteTime value={destination.createdAt} />
          </Fact>
        </dl>
      </Panel>

      {/* Second on the page, deliberately. Being able to prove it works — before
          a real lead is the thing that finds out — is what #42 asks for, and
          burying it under an edit form would make it the thing nobody presses. */}
      <Panel className="mt-6">
        <PanelHeader
          title="Prove it works"
          description="Sends a sample payload in exactly the shape a real submission takes, and shows you the response it actually got — status code and body, not a green tick."
        />
        <PanelBody>
          <TestDeliveryForm
            slug={workspace.slug}
            endpointPublicId={endpoint.publicId}
            destinationId={destination.id}
          />
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Delivery log"
          description={
            attempts.length > 0
              ? "Every attempt, newest first. Retries append rather than overwrite, so the failure that explains an outage is still here after it recovers."
              : undefined
          }
        />

        {attempts.length === 0 ? (
          <EmptyState title="Nothing has been delivered here yet.">
            The next submission to this endpoint will appear here within seconds
            of landing, with what we sent and what came back.
          </EmptyState>
        ) : (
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
                        href={`/app/${workspace.slug}/submissions/${attempt.submissionPublicId}`}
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
        )}
      </Panel>

      {attempts.length > 0 ? (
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
                slug={workspace.slug}
                endpointPublicId={endpoint.publicId}
                destinationId={destination.id}
              />
            ))}
          </PanelBody>
        </Panel>
      ) : null}

      <Panel className="mt-6">
        <PanelHeader
          title="Edit"
          description="Changing the URL or the recipients takes effect on the next submission. Nothing that has already been delivered is re-sent."
        />
        <PanelBody>
          <EditDestinationForm
            slug={workspace.slug}
            endpointPublicId={endpoint.publicId}
            destinationId={destination.id}
            kind={destination.kind}
            name={destination.name}
            config={destination.config}
          />
        </PanelBody>
      </Panel>

      {isSheets && destination.health.state !== "disconnected" ? (
        <Panel className="mt-6">
          <PanelHeader
            title="Google connection"
            description="Point it at another spreadsheet, or connect as a different Google account. The destination, its log and its history stay as they are."
          />
          <PanelBody>
            <ReconnectGoogleSheetsForm
              slug={workspace.slug}
              endpointPublicId={endpoint.publicId}
              destinationId={destination.id}
              urgent={false}
            />
          </PanelBody>
        </Panel>
      ) : null}

      <Panel className="mt-6">
        <PanelHeader
          title={destination.enabled ? "Pause" : "Resume"}
          description={
            destination.enabled
              ? "Stops deliveries without losing anything. Submissions keep arriving and keep being stored — you can send them here by hand from the log once it is fixed."
              : "Start delivering new submissions here again. The ones that arrived while it was paused stay where they are; send them from the log if you want them."
          }
        />
        <PanelBody>
          <PauseDestinationForm
            slug={workspace.slug}
            endpointPublicId={endpoint.publicId}
            destinationId={destination.id}
            enabled={destination.enabled}
          />
        </PanelBody>
      </Panel>

      <Panel className="mt-6">
        <PanelHeader
          title="Remove"
          description="Stops delivery and takes it off the list. The delivery history stays readable — “why did this lead never reach my CRM in June?” has to still have an answer."
        />
        <PanelBody>
          <DeleteDestinationForm
            slug={workspace.slug}
            endpointPublicId={endpoint.publicId}
            destinationId={destination.id}
          />
        </PanelBody>
      </Panel>
    </Container>
  );
}
