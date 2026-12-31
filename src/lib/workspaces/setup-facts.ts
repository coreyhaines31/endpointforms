import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";

// Relative, extension-bearing imports, matching `./endpoints.ts`.
import { withWorkspace } from "../../db/index.ts";
import { destinations, endpoints, submissions } from "../../db/schema.ts";
import type { SetupFacts } from "./setup-checklist.ts";
import type { EndpointListItem } from "./types.ts";

/**
 * What the setup checklist needs to know, read from data the product already
 * has (`./setup-checklist.ts`).
 *
 * The endpoint list is passed in rather than read again: the overview already
 * holds it, with each endpoint's submission and awaiting counts. The two facts
 * it does not hold are counted here, in one workspace-scoped transaction:
 * submissions that came from a web page, and the destinations switched on.
 */
export async function readSetupFacts(
  workspaceId: string,
  endpointList: readonly EndpointListItem[],
  options: { mailConfigured: boolean },
): Promise<SetupFacts> {
  // Newest first, as `listEndpointsWithStats` returns them; archived sort last.
  const live = endpointList.filter((endpoint) => endpoint.archivedAt === null);
  const hosted = live.filter((endpoint) => endpoint.hasSchema);
  const submissionCount = endpointList.reduce((total, e) => total + e.submissionCount, 0);
  const awaiting = endpointList.reduce((total, e) => total + e.awaitingCount, 0);

  const { webSubmissionCount, emailDestinationCount, integrationCount } = await withWorkspace(
    workspaceId,
    async (ws) => {
      const [web] = await ws.tx
        .select({ count: sql<number>`count(*)::int` })
        .from(submissions)
        .where(ws.where(submissions, isNotNull(submissions.referrer)));

      const enabled = await ws.tx
        .select({ kind: destinations.kind, count: sql<number>`count(*)::int` })
        .from(destinations)
        .innerJoin(
          endpoints,
          and(eq(endpoints.id, destinations.endpointId), eq(endpoints.workspaceId, workspaceId)),
        )
        .where(
          ws.where(destinations, and(eq(destinations.enabled, true), isNull(endpoints.deletedAt))),
        )
        .groupBy(destinations.kind);

      const countOf = (kinds: readonly string[]) =>
        enabled
          .filter((row) => kinds.includes(row.kind))
          .reduce((total, row) => total + row.count, 0);

      return {
        webSubmissionCount: web?.count ?? 0,
        emailDestinationCount: countOf(["email"]),
        integrationCount: countOf(["webhook", "slack", "google_sheets"]),
      };
    },
  );

  return {
    endpointCount: live.length,
    firstEndpointPublicId: live[0]?.publicId ?? null,
    hostedFormCount: hosted.length,
    firstHostedFormPublicId: hosted[0]?.publicId ?? null,
    submissionCount,
    webSubmissionCount,
    outcomeCount: submissionCount - awaiting,
    emailDestinationCount,
    integrationCount,
    mailConfigured: options.mailConfigured,
  };
}
