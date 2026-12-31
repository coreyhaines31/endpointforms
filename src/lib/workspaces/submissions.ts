import { and, asc, desc, eq, gte, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";

// Relative, extension-bearing imports, matching `./queries.ts` and `src/db/`.
import { withWorkspace } from "../../db/index.ts";
import {
  deliveryAttempts,
  destinations,
  endpoints,
  submissionFiles,
  submissions,
} from "../../db/schema.ts";
import { NOWHERE_GRACE_SECONDS } from "../destinations/reach.ts";
import { publicEmailVerification } from "../email-verification/types.ts";
import { SPAM_VIEWS, spamViewOf } from "../spam/flag.ts";
import type {
  SubmissionDetail,
  SubmissionExportRow,
  SubmissionFilters,
  SubmissionListItem,
  SubmissionPage,
} from "./types.ts";

/**
 * The inbox (#40).
 *
 * Everything here runs inside `withWorkspace()`. The filters are built from
 * query-string values that have already been narrowed to the enum members they
 * claim to be — see `parseSubmissionFilters` below, which is the only thing that
 * turns a `URLSearchParams` into a filter and therefore the only place an
 * unexpected string can be stopped.
 *
 * Pagination is offset-based. A cursor would survive rows arriving mid-scroll,
 * but the inbox is sorted by arrival time descending and new rows land on page
 * one, so the failure a cursor prevents is one this ordering does not have. Page
 * numbers are also linkable, which "load more" is not.
 */

export const PAGE_SIZE = 50;

/** How many rows one export may contain. Beyond this the answer is the API. */
export const EXPORT_LIMIT = 10_000;

const ORIGINS = ["human", "agent", "unverified"] as const;
const LANES = ["submissions", "partials"] as const;
const VERDICTS = ["won", "lost", "disqualified", "awaiting"] as const;

/**
 * Turns a URL's query string into filters.
 *
 * Anything unrecognised is dropped rather than rejected: a stale bookmark with a
 * filter we have since renamed should show the inbox, not an error page. The
 * enum narrowing here is what keeps an arbitrary string out of a SQL `in (…)`.
 */
export function parseSubmissionFilters(
  params: Record<string, string | string[] | undefined>,
): SubmissionFilters {
  const one = (key: string): string | null => {
    const value = params[key];
    const first = Array.isArray(value) ? value[0] : value;
    const trimmed = (first ?? "").trim();
    return trimmed.length > 0 ? trimmed : null;
  };

  const many = (key: string): string[] => {
    const value = params[key];
    const raw = Array.isArray(value) ? value : value ? [value] : [];
    return raw.flatMap((entry) => entry.split(",")).map((entry) => entry.trim());
  };

  const origin = many("origin").filter((value): value is (typeof ORIGINS)[number] =>
    (ORIGINS as readonly string[]).includes(value),
  );
  const verdict = many("verdict").filter((value): value is (typeof VERDICTS)[number] =>
    (VERDICTS as readonly string[]).includes(value),
  );

  const page = Number.parseInt(one("page") ?? "1", 10);
  // `spam=hide` or `spam=only`. A view rather than a list of states, because
  // the inbox asks "show me the spam or don't", and a person who marked a lead
  // "Not spam" expects it on the hidden-spam side without having to know why.
  const spamView = one("spam");
  const spam = spamView === "hide" || spamView === "only" ? [...SPAM_VIEWS[spamView]] : [];

  return {
    // Anything unrecognised is the submissions lane, which is what this screen
    // was before #37 and what every existing bookmark means.
    lane: LANES.includes(one("lane") as (typeof LANES)[number])
      ? (one("lane") as (typeof LANES)[number])
      : "submissions",
    endpointPublicId: one("endpoint"),
    origin,
    verdict,
    spam,
    from: parseDay(one("from")),
    // `to` is inclusive of the whole day someone typed, so it is stored as the
    // start of the *next* day and compared with `<`. A filter that silently
    // excluded everything submitted after midnight on the end date would look
    // like missing data, which is the one thing this screen must never look like.
    to: parseDay(one("to"), 1),
    q: one("q"),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

function parseDay(value: string | null, addDays = 0): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + addDays);
  return date;
}

/** True when the filters would narrow anything. Drives the empty-state wording. */
export function hasActiveFilters(filters: SubmissionFilters): boolean {
  return Boolean(
    filters.endpointPublicId ||
      filters.origin.length > 0 ||
      filters.verdict.length > 0 ||
      (filters.spam?.length ?? 0) > 0 ||
      filters.from ||
      filters.to ||
      filters.q,
  );
}

/** The filters as a query string, for pagination links and the export URL. */
export function filtersToSearchParams(
  filters: SubmissionFilters,
  overrides: { page?: number } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  // Omitted for the default lane, so a shared inbox URL looks the way it always
  // did and an export link is unchanged.
  if (filters.lane !== "submissions") params.set("lane", filters.lane);
  if (filters.endpointPublicId) params.set("endpoint", filters.endpointPublicId);
  if (filters.origin.length > 0) params.set("origin", filters.origin.join(","));
  if (filters.verdict.length > 0) params.set("verdict", filters.verdict.join(","));
  const spamView = spamViewOf(filters.spam);
  if (spamView) params.set("spam", spamView);
  if (filters.from) params.set("from", filters.from.toISOString().slice(0, 10));
  if (filters.to) {
    // Undo the +1 day `parseDay` applied, so the link round-trips to the same date.
    const inclusive = new Date(filters.to);
    inclusive.setUTCDate(inclusive.getUTCDate() - 1);
    params.set("to", inclusive.toISOString().slice(0, 10));
  }
  if (filters.q) params.set("q", filters.q);

  const page = overrides.page ?? filters.page;
  if (page > 1) params.set("page", String(page));

  return params;
}

/**
 * The predicate every list, count and export share.
 *
 * One function so a filter can never mean one thing in the table and another in
 * the export beside it — "the CSV has different rows than the screen" is the
 * kind of bug that costs the trust the whole product is selling.
 */
function filterConditions(filters: SubmissionFilters): (SQL | undefined)[] {
  const conditions: (SQL | undefined)[] = [];

  if (filters.endpointPublicId) {
    conditions.push(eq(endpoints.publicId, filters.endpointPublicId));
  }
  if (filters.origin.length > 0) {
    conditions.push(inArray(submissions.origin, filters.origin));
  }
  if (filters.verdict.length > 0) {
    conditions.push(inArray(submissions.verdict, filters.verdict));
  }
  if (filters.spam && filters.spam.length > 0) {
    conditions.push(inArray(submissions.spamState, filters.spam));
  }
  if (filters.from) conditions.push(gte(submissions.submittedAt, filters.from));
  if (filters.to) conditions.push(lt(submissions.submittedAt, filters.to));

  if (filters.q) {
    // Across the submitted values and the public ID, which is what someone has
    // in hand when a colleague forwards them "submission sub_…".
    const pattern = `%${escapeLike(filters.q)}%`;
    conditions.push(
      sql`(${submissions.values}::text ilike ${pattern} escape '\\' or ${submissions.publicId} ilike ${pattern} escape '\\')`,
    );
  }

  return conditions;
}

/** `%`, `_` and the escape character itself are literals when someone types them. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

const listColumns = {
  emailVerification: submissions.emailVerification,
  publicId: submissions.publicId,
  endpointPublicId: endpoints.publicId,
  endpointName: endpoints.name,
  submittedAt: submissions.submittedAt,
  origin: submissions.origin,
  // Spam is its own axis (#31), beside origin rather than folded into it.
  spamState: submissions.spamState,
  spamScore: submissions.spamScore,
  verdict: submissions.verdict,
  verdictValue: submissions.verdictValue,
  verdictCurrency: submissions.verdictCurrency,
  values: submissions.values,
  utmSource: submissions.utmSource,
  utmMedium: submissions.utmMedium,
  utmCampaign: submissions.utmCampaign,
  referrer: submissions.referrer,
  /**
   * This submission was delivered nowhere (#65).
   *
   * Not "the endpoint is currently deaf" — that is a different question, asked
   * about the endpoint by `endpointReach`. This is the historical fact about
   * one lead: **no attempt to deliver it was ever made**, because at the moment
   * it arrived there was nothing switched on to deliver it to. It stays true
   * after a destination is added later, which is exactly the case worth seeing:
   * the leads that fell in the gap.
   *
   * Every delivery writes a row whatever happens — see the `catch` in
   * `dispatch.ts`, which exists so that a delivery cannot vanish without a
   * trace — so "no attempt row" means one thing only.
   *
   * The age clause is the in-flight guard, and `NOWHERE_GRACE_SECONDS` carries
   * its reasoning.
   */
  deliveredNowhere: sql<boolean>`(
    ${submissions.submittedAt} < now() - make_interval(secs => ${NOWHERE_GRACE_SECONDS})
    and not exists (
      select 1 from ${deliveryAttempts} a
      where a.submission_id = ${submissions.id}
        and a.workspace_id = ${submissions.workspaceId}
    )
  )`,
} as const;

/** One page of the inbox, plus the totals the header needs to say anything useful. */
export async function listSubmissions(
  workspaceId: string,
  filters: SubmissionFilters,
): Promise<SubmissionPage> {
  return withWorkspace(workspaceId, async (ws) => {
    const where = ws.where(submissions, ...filterConditions(filters));
    const offset = (filters.page - 1) * PAGE_SIZE;

    const [rows, [totals]] = await Promise.all([
      ws.tx
        .select(listColumns)
        .from(submissions)
        .innerJoin(endpoints, eq(endpoints.id, submissions.endpointId))
        .where(where)
        .orderBy(desc(submissions.submittedAt), desc(submissions.id))
        .limit(PAGE_SIZE)
        .offset(offset),

      ws.tx
        .select({
          total: sql<number>`count(*)::int`,
          awaiting: sql<number>`(count(*) filter (where ${submissions.verdict} = 'awaiting'))::int`,
        })
        .from(submissions)
        .innerJoin(endpoints, eq(endpoints.id, submissions.endpointId))
        .where(where),
    ]);

    return {
      rows: rows.map(toListItem),
      total: totals?.total ?? 0,
      awaiting: totals?.awaiting ?? 0,
      page: filters.page,
      pageSize: PAGE_SIZE,
    };
  });
}

/**
 * Where a cursor page resumes: the last row's `submitted_at` and id.
 *
 * `at` is Postgres's own text for the timestamp, at microsecond precision. A JS
 * `Date` keeps milliseconds, and a cursor rounded to the millisecond would skip
 * every row that arrived in the same millisecond as the last one on the page.
 */
export type SubmissionCursor = { at: string; id: string };

export type SubmissionCursorPage = {
  rows: (SubmissionListItem & { cursor: SubmissionCursor })[];
  /** Null on the last page. */
  next: SubmissionCursor | null;
};

/**
 * One page of submissions after a cursor, for the agent API (#133).
 *
 * The inbox pages by offset (see the note at the top of this file); an API
 * client paging through thousands of rows while new ones arrive needs a cursor
 * that does not shift under it. Same predicate as the inbox and the export, same
 * order — newest first, ties broken by id.
 */
export async function listSubmissionsAfter(
  workspaceId: string,
  filters: SubmissionFilters,
  options: { after: SubmissionCursor | null; limit: number },
): Promise<SubmissionCursorPage> {
  return withWorkspace(workspaceId, async (ws) => {
    const after = options.after
      ? sql`(${submissions.submittedAt}, ${submissions.id}) < (${options.after.at}::timestamptz, ${options.after.id}::uuid)`
      : undefined;

    const rows = await ws.tx
      .select({
        ...listColumns,
        cursorId: submissions.id,
        cursorAt: sql<string>`to_char(${submissions.submittedAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
      })
      .from(submissions)
      .innerJoin(endpoints, eq(endpoints.id, submissions.endpointId))
      .where(ws.where(submissions, and(...filterConditions(filters), after)))
      .orderBy(desc(submissions.submittedAt), desc(submissions.id))
      .limit(options.limit + 1);

    const page = rows.slice(0, options.limit).map((row) => ({
      ...toListItem(row),
      cursor: { at: row.cursorAt, id: row.cursorId },
    }));

    return {
      rows: page,
      next: rows.length > options.limit ? (page[page.length - 1]?.cursor ?? null) : null,
    };
  });
}

/**
 * Soft-deletes one submission. False when it is not this workspace's, or is
 * already deleted.
 *
 * Soft, like every other delete in the data model: the row stops appearing in
 * the inbox, exports, the API and Yield, and outcome posts stop matching it.
 */
export async function deleteSubmission(workspaceId: string, publicId: string): Promise<boolean> {
  return withWorkspace(workspaceId, async (ws) => {
    const deleted = await ws.tx
      .update(submissions)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(ws.where(submissions, eq(submissions.publicId, publicId)))
      .returning({ id: submissions.id });
    return deleted.length > 0;
  });
}

/** Every matching row, for an export. Same predicate, no page. */
export async function listSubmissionsForExport(
  workspaceId: string,
  filters: SubmissionFilters,
): Promise<SubmissionExportRow[]> {
  return withWorkspace(workspaceId, async (ws) => {
    const rows = await ws.tx
      .select({
        ...listColumns,
        originReasons: submissions.originReasons,
        spamReasons: submissions.spamReasons,
        utmTerm: submissions.utmTerm,
        utmContent: submissions.utmContent,
        clickIds: submissions.clickIds,
        userAgent: submissions.userAgent,
        verdictAt: submissions.verdictAt,
        verdictSource: submissions.verdictSource,
        rawBody: submissions.rawBody,
        rawContentType: submissions.rawContentType,
        rowId: submissions.id,
      })
      .from(submissions)
      .innerJoin(endpoints, eq(endpoints.id, submissions.endpointId))
      .where(ws.where(submissions, ...filterConditions(filters)))
      .orderBy(desc(submissions.submittedAt), desc(submissions.id))
      .limit(EXPORT_LIMIT);

    // The attachments each row really owns. A file-shaped object in `values`
    // is whatever the submitter typed; these rows are what we stored.
    const owned = new Map<string, Map<string, Date | null>>();
    const ids = rows.map((row) => row.rowId);
    for (let i = 0; i < ids.length; i += 1_000) {
      const files = await ws.tx
        .select({
          submissionId: submissionFiles.submissionId,
          publicId: submissionFiles.publicId,
          expiresAt: submissionFiles.expiresAt,
        })
        .from(submissionFiles)
        .where(
          ws.where(
            submissionFiles,
            inArray(submissionFiles.submissionId, ids.slice(i, i + 1_000)),
            isNull(submissionFiles.purgedAt),
          ),
        );
      for (const file of files) {
        const forRow = owned.get(file.submissionId) ?? new Map<string, Date | null>();
        forRow.set(file.publicId, file.expiresAt);
        owned.set(file.submissionId, forRow);
      }
    }

    return rows.map((row) => ({
      ownedFiles: owned.get(row.rowId) ?? new Map<string, Date | null>(),
      ...toListItem(row),
      spamReasons: asSpamReasons(row.spamReasons),
      utmTerm: row.utmTerm,
      utmContent: row.utmContent,
      clickIds: asRecord(row.clickIds),
      userAgent: row.userAgent,
      verdictAt: row.verdictAt,
      verdictSource: row.verdictSource,
      rawBody: row.rawBody,
      rawContentType: row.rawContentType,
      originReasons: asReasons(row.originReasons),
    }));
  });
}

/**
 * One submission, everything about it, and its delivery history.
 *
 * The delivery join is left, and outer on the destination, so an attempt whose
 * destination was later removed still appears. A gap in a delivery log reads as
 * "it was never sent", which is the wrong answer and an expensive one.
 */
export async function getSubmission(
  workspaceId: string,
  publicId: string,
): Promise<SubmissionDetail | null> {
  return withWorkspace(workspaceId, async (ws) => {
    const [row] = await ws.tx
      .select({
        ...listColumns,
        id: submissions.id,
        originReasons: submissions.originReasons,
        spamReasons: submissions.spamReasons,
        utmTerm: submissions.utmTerm,
        utmContent: submissions.utmContent,
        clickIds: submissions.clickIds,
        userAgent: submissions.userAgent,
        ipHash: submissions.ipHash,
        rawBody: submissions.rawBody,
        rawContentType: submissions.rawContentType,
        verdictAt: submissions.verdictAt,
        verdictSource: submissions.verdictSource,
        schemaVersionId: submissions.schemaVersionId,
        idempotencyKey: submissions.idempotencyKey,
        createdAt: submissions.createdAt,
      })
      .from(submissions)
      .innerJoin(endpoints, eq(endpoints.id, submissions.endpointId))
      .where(ws.where(submissions, eq(submissions.publicId, publicId)))
      .limit(1);

    if (!row) return null;

    const deliveries = await ws.tx
      .select({
        id: deliveryAttempts.id,
        attempt: deliveryAttempts.attempt,
        status: deliveryAttempts.status,
        responseStatus: deliveryAttempts.responseStatus,
        error: deliveryAttempts.error,
        startedAt: deliveryAttempts.startedAt,
        completedAt: deliveryAttempts.completedAt,
        nextRetryAt: deliveryAttempts.nextRetryAt,
        createdAt: deliveryAttempts.createdAt,
        destinationName: destinations.name,
        destinationKind: destinations.kind,
      })
      .from(deliveryAttempts)
      .leftJoin(destinations, eq(destinations.id, deliveryAttempts.destinationId))
      .where(ws.where(deliveryAttempts, eq(deliveryAttempts.submissionId, row.id)))
      .orderBy(desc(deliveryAttempts.createdAt));

    // Read from `submission_files`, not from `values` (#66). The two normally
    // agree, and where they cannot the table is the one that is right: a file
    // posted under a reserved field name has its reference stripped from
    // `values` along with our other plumbing, and reading the attachments off
    // `values` would make that file invisible in the one screen that exists to
    // prove nothing was lost.
    const files = await ws.tx
      .select({
        publicId: submissionFiles.publicId,
        fieldKey: submissionFiles.fieldKey,
        filename: submissionFiles.filename,
        declaredContentType: submissionFiles.declaredContentType,
        detectedContentType: submissionFiles.detectedContentType,
        size: submissionFiles.size,
        sha256: submissionFiles.sha256,
        purgedAt: submissionFiles.purgedAt,
        expiresAt: submissionFiles.expiresAt,
        createdAt: submissionFiles.createdAt,
      })
      .from(submissionFiles)
      .where(ws.where(submissionFiles, eq(submissionFiles.submissionId, row.id)))
      .orderBy(asc(submissionFiles.createdAt), asc(submissionFiles.publicId));

    return {
      ...toListItem(row),
      originReasons: asReasons(row.originReasons),
      spamReasons: asSpamReasons(row.spamReasons),
      utmTerm: row.utmTerm,
      utmContent: row.utmContent,
      clickIds: asRecord(row.clickIds),
      userAgent: row.userAgent,
      ipHash: row.ipHash,
      rawBody: row.rawBody,
      rawContentType: row.rawContentType,
      verdictAt: row.verdictAt,
      verdictSource: row.verdictSource,
      schemaVersionId: row.schemaVersionId,
      idempotencyKey: row.idempotencyKey,
      createdAt: row.createdAt,
      deliveries,
      files,
    };
  });
}

// ---------------------------------------------------------------------------

type ListRow = {
  [K in keyof typeof listColumns]: unknown;
};

/**
 * `jsonb` arrives as `unknown` from the driver, and a row written by an older
 * build may not match today's type. Everything below coerces rather than casts:
 * a submission whose values we cannot read is still a submission, and it must
 * render as an empty object rather than throwing the whole inbox away.
 */
function toListItem(row: ListRow): SubmissionListItem {
  return {
    emailVerification: publicEmailVerification(row.emailVerification),
    publicId: String(row.publicId),
    endpointPublicId: String(row.endpointPublicId),
    endpointName: String(row.endpointName),
    submittedAt: row.submittedAt as Date,
    origin: row.origin as SubmissionListItem["origin"],
    spamState: row.spamState as SubmissionListItem["spamState"],
    spamScore: Number(row.spamScore ?? 0),
    verdict: row.verdict as SubmissionListItem["verdict"],
    verdictValue: (row.verdictValue as string | null) ?? null,
    verdictCurrency: (row.verdictCurrency as string | null) ?? null,
    values: asRecord(row.values),
    utmSource: (row.utmSource as string | null) ?? null,
    utmMedium: (row.utmMedium as string | null) ?? null,
    utmCampaign: (row.utmCampaign as string | null) ?? null,
    referrer: (row.referrer as string | null) ?? null,
    deliveredNowhere: row.deliveredNowhere === true,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * The same tolerance the Origin reader has, for the same reason: a row written
 * by an older build, or one that predates spam scoring entirely, must render as
 * "nothing recorded" rather than throwing on the screen someone opened to find
 * out where their lead went.
 */
function asSpamReasons(value: unknown): SubmissionDetail["spamReasons"] {
  return Array.isArray(value) ? (value as SubmissionDetail["spamReasons"]) : [];
}

function asReasons(value: unknown): SubmissionDetail["originReasons"] {
  return Array.isArray(value) ? (value as SubmissionDetail["originReasons"]) : [];
}

/** Every distinct field name that appears in these rows' values, in first-seen order. */
export function collectValueKeys(rows: { values: Record<string, unknown> }[]): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row.values)) {
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
  }
  return keys;
}
