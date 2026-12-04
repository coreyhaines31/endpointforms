import { computeHindsight } from "@/lib/hindsight/compare";
import type { HindsightReport } from "@/lib/hindsight/types";
import { describeFailure } from "@/lib/destinations/retry";
import type { DeliveryLogRow, DestinationListItem } from "@/lib/destinations/types";
import { parseSchemaDocument, type FormSchemaDocument } from "@/lib/schema/format";
import type {
  OriginReason,
  OriginState,
  SubmissionDetail,
  SubmissionListItem,
  SubmissionVerdict,
} from "@/lib/workspaces/types";
import { computeYield } from "@/lib/yield/compute";
import type { YieldGroup, YieldReport, YieldTallies } from "@/lib/yield/types";

import reasons from "./origin-reasons.json";

/**
 * The sample workspace behind `/demo` (#169).
 *
 * Everything here is fixture data, built in memory on each request. Nothing in
 * this module, or anything it imports, opens a database connection or makes a
 * network call — the demo has no way to read or write a real workspace.
 *
 * The numbers go through the product's own arithmetic: Yield is `computeYield`,
 * the split test is `computeHindsight`, and the Origin reasons in
 * `origin-reasons.json` are what `decideOrigin` returned for a browser request,
 * a `python-requests` script and a call to the agent tool surface. So the demo
 * shows what the product would actually say about this data, not a mock-up of it.
 *
 * Every person, company and address is invented, and every domain is an
 * `example.*` domain reserved for documentation.
 */

export const DEMO_SLUG = "demo";
export const DEMO_WORKSPACE_NAME = "Fernbrook Software (sample)";
export const DEMO_BASE = "/demo";

const ORIGIN_REASONS = reasons as Record<OriginState, OriginReason[]>;

type Endpoint = {
  publicId: string;
  name: string;
  submissionCount: number;
  awaitingCount: number;
  lastMinutesAgo: number;
};

export const DEMO_ENDPOINTS: Endpoint[] = [
  { publicId: "ep_demo_request", name: "Demo request", submissionCount: 268, awaitingCount: 152, lastMinutesAgo: 4 },
  { publicId: "ep_pricing_contact", name: "Pricing page contact", submissionCount: 96, awaitingCount: 54, lastMinutesAgo: 47 },
  { publicId: "ep_webinar", name: "Webinar sign-up", submissionCount: 48, awaitingCount: 30, lastMinutesAgo: 190 },
];

export const DEMO_PRIMARY_ENDPOINT = DEMO_ENDPOINTS[0];

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

// ---------------------------------------------------------------------------
// Yield
// ---------------------------------------------------------------------------

type Counts = {
  submissions: number;
  won: number;
  lost: number;
  disqualified: number;
  wonWithValue: number;
  totalUsd: number;
  largestUsd: number;
  visitors?: number;
  awaitingOlderThanMedian?: number;
};

function tallies(counts: Counts, now: Date): YieldTallies {
  const awaiting = counts.submissions - counts.won - counts.lost - counts.disqualified;
  return {
    submissions: counts.submissions,
    won: counts.won,
    lost: counts.lost,
    disqualified: counts.disqualified,
    awaiting,
    wonWithoutValue: counts.won - counts.wonWithValue,
    money:
      counts.wonWithValue > 0
        ? [
            {
              currency: "USD",
              totalCents: BigInt(counts.totalUsd) * BigInt(100),
              wonWithValue: counts.wonWithValue,
              largestCents: BigInt(counts.largestUsd) * BigInt(100),
            },
          ]
        : [],
    moneyUnreadable: false,
    visitors: counts.visitors ?? null,
    firstSubmissionAt: new Date(now.getTime() - 90 * DAY),
    lastSubmissionAt: new Date(now.getTime() - 4 * MINUTE),
    timing: {
      medianDaysToVerdict: 18,
      p90DaysToVerdict: 41,
      awaitingOlderThanMedian: counts.awaitingOlderThanMedian ?? Math.round(awaiting * 0.26),
    },
    excluded: null,
  };
}

const WORKSPACE_COUNTS: Counts = {
  submissions: 412,
  won: 23,
  lost: 41,
  disqualified: 112,
  wonWithValue: 21,
  totalUsd: 412_800,
  largestUsd: 48_000,
  awaitingOlderThanMedian: 61,
};

const BY_ENDPOINT: Record<string, Counts> = {
  ep_demo_request: { submissions: 268, won: 18, lost: 27, disqualified: 71, wonWithValue: 16, totalUsd: 331_200, largestUsd: 48_000 },
  ep_pricing_contact: { submissions: 96, won: 5, lost: 12, disqualified: 25, wonWithValue: 5, totalUsd: 81_600, largestUsd: 24_000 },
  ep_webinar: { submissions: 48, won: 0, lost: 2, disqualified: 16, wonWithValue: 0, totalUsd: 0, largestUsd: 0 },
};

const BY_ORIGIN: { key: OriginState; label: string; counts: Counts }[] = [
  { key: "human", label: "Human", counts: { submissions: 318, won: 22, lost: 37, disqualified: 71, wonWithValue: 20, totalUsd: 398_400, largestUsd: 48_000 } },
  { key: "agent", label: "Agent", counts: { submissions: 21, won: 1, lost: 2, disqualified: 3, wonWithValue: 1, totalUsd: 14_400, largestUsd: 14_400 } },
  { key: "unverified", label: "Unverified", counts: { submissions: 73, won: 0, lost: 2, disqualified: 38, wonWithValue: 0, totalUsd: 0, largestUsd: 0 } },
];

const BY_SOURCE: { key: string | null; label: string; counts: Counts }[] = [
  { key: "google", label: "google", counts: { submissions: 190, won: 9, lost: 16, disqualified: 70, wonWithValue: 8, totalUsd: 142_000, largestUsd: 24_000 } },
  { key: "linkedin", label: "linkedin", counts: { submissions: 88, won: 8, lost: 12, disqualified: 22, wonWithValue: 8, totalUsd: 201_600, largestUsd: 48_000 } },
  { key: null, label: "(not set)", counts: { submissions: 76, won: 4, lost: 8, disqualified: 12, wonWithValue: 3, totalUsd: 52_800, largestUsd: 21_600 } },
  { key: "newsletter", label: "newsletter", counts: { submissions: 58, won: 2, lost: 5, disqualified: 8, wonWithValue: 2, totalUsd: 16_400, largestUsd: 9_800 } },
];

export function demoWorkspaceYield(now: Date): YieldReport {
  return computeYield(tallies(WORKSPACE_COUNTS, now));
}

export function demoEndpointYield(publicId: string, now: Date): YieldReport {
  const endpoint = DEMO_ENDPOINTS.find((entry) => entry.publicId === publicId) ?? DEMO_PRIMARY_ENDPOINT;
  return computeYield(tallies(BY_ENDPOINT[endpoint.publicId], now), {
    endpointPublicId: endpoint.publicId,
    endpointName: endpoint.name,
    from: null,
    to: null,
  });
}

export function demoYieldByEndpoint(now: Date): YieldGroup[] {
  return DEMO_ENDPOINTS.map((endpoint) => ({
    key: endpoint.publicId,
    label: endpoint.name,
    report: computeYield(tallies(BY_ENDPOINT[endpoint.publicId], now)),
  }));
}

export function demoYieldByOrigin(now: Date): YieldGroup[] {
  return BY_ORIGIN.map((group) => ({
    key: group.key,
    label: group.label,
    report: computeYield(tallies(group.counts, now)),
  }));
}

export function demoYieldBySource(now: Date): YieldGroup[] {
  return BY_SOURCE.map((group) => ({
    key: group.key,
    label: group.label,
    report: computeYield(tallies(group.counts, now)),
  }));
}

export const DEMO_ORIGIN_COUNTS: Record<OriginState, number> = {
  human: 318,
  agent: 21,
  unverified: 73,
};

// ---------------------------------------------------------------------------
// The split test
// ---------------------------------------------------------------------------

export function demoSplitTest(now: Date): HindsightReport {
  const startedAt = new Date(now.getTime() - 47 * DAY);
  return computeHindsight({
    now,
    test: {
      id: "test_demo_form_length",
      publicId: "st_form_length",
      endpointPublicId: DEMO_PRIMARY_ENDPOINT.publicId,
      endpointName: DEMO_PRIMARY_ENDPOINT.name,
      name: "Short form vs. a budget question",
      status: "running",
      startedAt,
      stoppedAt: null,
      preRegistered: null,
      variants: [
        { id: "var_short", name: "Short form (4 fields)", isControl: true, weight: 1, schemaVersionId: null },
        { id: "var_budget", name: "With budget question (6 fields)", isControl: false, weight: 1, schemaVersionId: "schema_v4" },
      ],
    },
    tallies: [
      {
        variantId: "var_short",
        tallies: tallies(
          { submissions: 142, won: 7, lost: 13, disqualified: 46, wonWithValue: 6, totalUsd: 96_000, largestUsd: 24_000, visitors: 2_410, awaitingOlderThanMedian: 22 },
          now,
        ),
      },
      {
        variantId: "var_budget",
        tallies: tallies(
          { submissions: 102, won: 10, lost: 11, disqualified: 18, wonWithValue: 9, totalUsd: 189_000, largestUsd: 48_000, visitors: 2_395, awaitingOlderThanMedian: 18 },
          now,
        ),
      },
    ],
    timing: {
      medianDaysToVerdict: 18,
      p90DaysToVerdict: 41,
      awaitingOlderThanMedian: 40,
      submissionsPerMonth: 140,
      gradedShare: 0.43,
    },
  });
}

// ---------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------

function parse(input: unknown): FormSchemaDocument {
  const parsed = parseSchemaDocument(input);
  if (!parsed.ok) throw new Error(`demo schema is invalid: ${parsed.errors.join(" ")}`);
  return parsed.document;
}

export const DEMO_FORM: FormSchemaDocument = parse({
  name: "Book a demo",
  fields: [
    { key: "name", label: "Your name", type: "text", required: true },
    { key: "work_email", label: "Work email", type: "email", required: true },
    { key: "company", label: "Company", type: "text", required: true },
    {
      key: "team_size",
      label: "Team size",
      type: "select",
      required: true,
      options: [
        { value: "1-10", label: "1–10" },
        { value: "11-50", label: "11–50" },
        { value: "51-200", label: "51–200" },
        { value: "201+", label: "201 or more" },
      ],
    },
    {
      key: "has_budget",
      label: "Is there budget for this?",
      type: "select",
      required: true,
      options: [
        { value: "yes", label: "Yes, approved" },
        { value: "exploring", label: "Still exploring" },
      ],
    },
    { key: "budget", label: "Rough annual budget (USD)", type: "number" },
    { key: "message", label: "What are you hoping to fix?", type: "textarea" },
  ],
  rules: [
    {
      label: "Ask for the number",
      when: { all: [{ field: "has_budget", op: "equals", value: "yes" }] },
      then: [
        { action: "show", field: "budget" },
        { action: "require", field: "budget" },
      ],
    },
  ],
});

// ---------------------------------------------------------------------------
// Submissions
// ---------------------------------------------------------------------------

type Seed = {
  id: string;
  minutesAgo: number;
  endpoint: Endpoint;
  origin: OriginState;
  verdict: SubmissionVerdict;
  valueUsd?: number;
  values: Record<string, unknown>;
  utm?: { source: string; medium: string; campaign: string };
  referrer?: string;
};

const [DEMO_REQUEST, PRICING, WEBINAR] = DEMO_ENDPOINTS;

const SEEDS: Seed[] = [
  {
    id: "sub_7hq2m4",
    minutesAgo: 4,
    endpoint: DEMO_REQUEST,
    origin: "human",
    verdict: "awaiting",
    values: { name: "Priya Raman", work_email: "priya@harborlight.example.com", company: "Harborlight Labs", team_size: "51-200", has_budget: "yes", budget: 36000, message: "Our demo form fills up with junk and sales stopped trusting it." },
    utm: { source: "linkedin", medium: "paid", campaign: "q4-ops-leaders" },
  },
  {
    id: "sub_7hq1x9",
    minutesAgo: 11,
    endpoint: DEMO_REQUEST,
    origin: "agent",
    verdict: "awaiting",
    values: { name: "Research request for Dana Whitfield", work_email: "dana@quillmore.example.org", company: "Quillmore", team_size: "11-50", has_budget: "exploring", message: "Collecting pricing and SSO details on behalf of the buyer." },
  },
  {
    id: "sub_7hpz3k",
    minutesAgo: 26,
    endpoint: DEMO_REQUEST,
    origin: "unverified",
    verdict: "awaiting",
    values: { name: "test", work_email: "seo-offers@mailbox.example.net", company: "Best Backlinks", team_size: "1-10", has_budget: "yes", budget: 1, message: "We can get you to page one of Google in 30 days, guaranteed." },
  },
  {
    id: "sub_7hpw8r",
    minutesAgo: 47,
    endpoint: PRICING,
    origin: "human",
    verdict: "awaiting",
    values: { name: "Marcus Oyelaran", work_email: "marcus@tidewater.example.com", company: "Tidewater Freight", question: "Do you have annual billing and an SSO add-on?" },
    utm: { source: "google", medium: "cpc", campaign: "brand-pricing" },
  },
  {
    id: "sub_7hpq1c",
    minutesAgo: 95,
    endpoint: DEMO_REQUEST,
    origin: "human",
    verdict: "disqualified",
    values: { name: "Jamie Holt", work_email: "jamie.holt@student.example.edu", company: "Coursework project", team_size: "1-10", has_budget: "exploring", message: "Researching form tools for a class assignment." },
    utm: { source: "google", medium: "cpc", campaign: "form-builder-generic" },
  },
  {
    id: "sub_7hpm6t",
    minutesAgo: 190,
    endpoint: WEBINAR,
    origin: "human",
    verdict: "awaiting",
    values: { name: "Elena Sorvino", email: "elena@brightfield.example.com", session: "Grading forms on closed deals" },
    utm: { source: "newsletter", medium: "email", campaign: "nov-webinar" },
  },
  {
    id: "sub_7hn9d2",
    minutesAgo: 60 * 6,
    endpoint: DEMO_REQUEST,
    origin: "unverified",
    verdict: "disqualified",
    values: { name: "John Smith", work_email: "jsmith1987@mailbox.example.net", company: "-", team_size: "201+", has_budget: "yes", budget: 999999, message: "Click here for crypto signals http://spam.example.net" },
  },
  {
    id: "sub_7hm4b8",
    minutesAgo: 60 * 26,
    endpoint: DEMO_REQUEST,
    origin: "human",
    verdict: "won",
    valueUsd: 24_000,
    values: { name: "Tomás Herrera", work_email: "tomas@saltmarsh.example.com", company: "Saltmarsh Analytics", team_size: "51-200", has_budget: "yes", budget: 30000, message: "Replacing two form tools and a Zapier chain." },
    utm: { source: "linkedin", medium: "paid", campaign: "q4-ops-leaders" },
  },
  {
    id: "sub_7hk7v5",
    minutesAgo: 60 * 31,
    endpoint: PRICING,
    origin: "agent",
    verdict: "lost",
    values: { name: "Comparison request", work_email: "procurement@oakhollow.example.org", company: "Oak Hollow Health", question: "Please send HIPAA and data residency terms." },
  },
  {
    id: "sub_7hj2n1",
    minutesAgo: 60 * 50,
    endpoint: DEMO_REQUEST,
    origin: "human",
    verdict: "won",
    valueUsd: 48_000,
    values: { name: "Grace Adeyemi", work_email: "grace@northpier.example.com", company: "North Pier Logistics", team_size: "201+", has_budget: "yes", budget: 50000, message: "Need to show the board which campaigns produce revenue." },
    utm: { source: "linkedin", medium: "paid", campaign: "q4-ops-leaders" },
  },
  {
    id: "sub_7hh8q3",
    minutesAgo: 60 * 73,
    endpoint: DEMO_REQUEST,
    origin: "human",
    verdict: "lost",
    values: { name: "Ben Kowalczyk", work_email: "ben@cinderpath.example.com", company: "Cinderpath", team_size: "11-50", has_budget: "exploring", message: "Evaluating against what we already have." },
    utm: { source: "google", medium: "cpc", campaign: "form-builder-generic" },
  },
  {
    id: "sub_7hf5w7",
    minutesAgo: 60 * 98,
    endpoint: PRICING,
    origin: "human",
    verdict: "won",
    valueUsd: 14_400,
    values: { name: "Aiko Tanabe", work_email: "aiko@lanternway.example.com", company: "Lanternway", question: "Can we move our 30 forms over in a week?" },
    referrer: "https://www.example.com/blog/form-spam",
  },
  {
    id: "sub_7hd1z6",
    minutesAgo: 60 * 121,
    endpoint: WEBINAR,
    origin: "unverified",
    verdict: "disqualified",
    values: { name: "aaaa", email: "aaaa@mailbox.example.net", session: "Grading forms on closed deals" },
  },
  {
    id: "sub_7hb6k0",
    minutesAgo: 60 * 145,
    endpoint: DEMO_REQUEST,
    origin: "human",
    verdict: "awaiting",
    values: { name: "Rosa Lindqvist", work_email: "rosa@greyfern.example.com", company: "Greyfern Studio", team_size: "11-50", has_budget: "yes", budget: 12000, message: "Agency, 14 client sites. Need one inbox." },
    utm: { source: "google", medium: "cpc", campaign: "agency-forms" },
  },
  {
    id: "sub_7h97p4",
    minutesAgo: 60 * 170,
    endpoint: DEMO_REQUEST,
    origin: "human",
    verdict: "disqualified",
    values: { name: "Felix Brandt", work_email: "felix@vendor.example.org", company: "Outbound Partners", team_size: "1-10", has_budget: "exploring", message: "Would you like to buy a list of 50,000 marketing leads?" },
    utm: { source: "google", medium: "cpc", campaign: "form-builder-generic" },
  },
];

function toListItem(seed: Seed, now: Date): SubmissionListItem {
  return {
    publicId: seed.id,
    endpointPublicId: seed.endpoint.publicId,
    endpointName: seed.endpoint.name,
    submittedAt: new Date(now.getTime() - seed.minutesAgo * MINUTE),
    origin: seed.origin,
    spamState: seed.origin === "unverified" && seed.verdict === "disqualified" ? "confirmed_spam" : "clear",
    spamScore: seed.origin === "unverified" ? 7 : 0,
    verdict: seed.verdict,
    verdictValue: seed.valueUsd ? `${seed.valueUsd}.00` : null,
    verdictCurrency: seed.valueUsd ? "USD" : null,
    values: seed.values,
    utmSource: seed.utm?.source ?? null,
    utmMedium: seed.utm?.medium ?? null,
    utmCampaign: seed.utm?.campaign ?? null,
    referrer: seed.referrer ?? null,
    deliveredNowhere: false,
  };
}

export function demoSubmissions(now: Date): SubmissionListItem[] {
  return SEEDS.map((seed) => toListItem(seed, now));
}

const USER_AGENTS: Record<OriginState, string> = {
  human:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  unverified: "python-requests/2.32.3",
  agent: "ExampleAssistant/1.4 (+https://assistant.example.com)",
};

export function demoSubmission(publicId: string, now: Date): SubmissionDetail | null {
  const seed = SEEDS.find((entry) => entry.id === publicId);
  if (!seed) return null;

  const item = toListItem(seed, now);
  const deliveries = demoDeliveriesFor(seed, item.submittedAt);

  return {
    ...item,
    originReasons: ORIGIN_REASONS[seed.origin],
    spamReasons: [],
    utmTerm: null,
    utmContent: null,
    clickIds: seed.utm?.medium === "cpc" ? { gclid: `Cj0KCQiA_demo_${seed.id}` } : {},
    userAgent: USER_AGENTS[seed.origin],
    ipHash: `ip_${seed.id.slice(-6)}a91c`,
    rawBody: JSON.stringify(seed.values, null, 2),
    rawContentType: "application/json",
    // Nine days after it arrived, or half an hour ago for the recent ones.
    verdictAt:
      seed.verdict === "awaiting"
        ? null
        : new Date(Math.min(item.submittedAt.getTime() + 9 * DAY, now.getTime() - 30 * MINUTE)),
    verdictSource: seed.verdict === "awaiting" ? null : "CRM outcome webhook",
    schemaVersionId: seed.endpoint === DEMO_REQUEST ? "schema_v3" : null,
    idempotencyKey: null,
    createdAt: item.submittedAt,
    deliveries,
    files: [],
  };
}

function demoDeliveriesFor(seed: Seed, at: Date): SubmissionDetail["deliveries"] {
  if (seed.endpoint !== DEMO_REQUEST) {
    return [
      {
        id: `del_${seed.id}_email`,
        attempt: 1,
        status: "succeeded",
        responseStatus: 202,
        error: null,
        startedAt: at,
        completedAt: new Date(at.getTime() + 900),
        nextRetryAt: null,
        createdAt: at,
        destinationName: "New lead email",
        destinationKind: "email",
      },
    ];
  }

  const failedHere = seed.id === FAILED_SUBMISSION;
  return [
    {
      id: `del_${seed.id}_email`,
      attempt: 1,
      status: "succeeded",
      responseStatus: 202,
      error: null,
      startedAt: at,
      completedAt: new Date(at.getTime() + 800),
      nextRetryAt: null,
      createdAt: at,
      destinationName: "New lead email",
      destinationKind: "email",
    },
    ...(failedHere
      ? [
          {
            id: `del_${seed.id}_crm_1`,
            attempt: 1,
            status: "failed" as const,
            responseStatus: 503,
            error: describeFailure("target_down", "CRM webhook"),
            startedAt: at,
            completedAt: new Date(at.getTime() + 1_400),
            nextRetryAt: null,
            createdAt: at,
            destinationName: "CRM webhook",
            destinationKind: "webhook",
          },
        ]
      : []),
    {
      id: `del_${seed.id}_crm`,
      attempt: failedHere ? 2 : 1,
      status: "succeeded",
      responseStatus: 200,
      error: null,
      startedAt: failedHere ? new Date(at.getTime() + MINUTE) : at,
      completedAt: new Date(at.getTime() + (failedHere ? MINUTE + 600 : 600)),
      nextRetryAt: null,
      createdAt: failedHere ? new Date(at.getTime() + MINUTE) : at,
      destinationName: "CRM webhook",
      destinationKind: "webhook",
    },
  ];
}

// ---------------------------------------------------------------------------
// Destinations
// ---------------------------------------------------------------------------

/** The submission whose first delivery to the CRM failed and was retried. */
const FAILED_SUBMISSION = "sub_7hq1x9";

export const DEMO_KIND_LABELS: Record<string, string> = {
  webhook: "Webhook",
  email: "Email",
  slack: "Slack",
  google_sheets: "Google Sheets",
};

export function demoDestinations(now: Date): DestinationListItem[] {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * MINUTE);
  return [
    {
      id: "dst_crm",
      kind: "webhook",
      name: "CRM webhook",
      enabled: true,
      createdAt: ago(60 * 24 * 62),
      defaultNotification: false,
      config: {
        summary: [
          { label: "URL", value: "https://crm.example.com/hooks/endpoint-leads" },
          { label: "Signing secret", value: "whsec_••••••••3f9a" },
        ],
        url: "https://crm.example.com/hooks/endpoint-leads",
        to: [],
        headerNames: [],
        hasSecret: true,
        sheet: null,
      },
      health: {
        state: "healthy",
        consecutiveFailures: 0,
        lastSuccessAt: ago(4),
        lastFailureAt: ago(11),
        lastAttemptAt: ago(4),
        pendingCount: 0,
        deadLetterCount: 0,
      },
    },
    {
      id: "dst_email",
      kind: "email",
      name: "New lead email",
      enabled: true,
      createdAt: ago(60 * 24 * 90),
      defaultNotification: true,
      config: {
        summary: [{ label: "To", value: "sales@fernbrook.example.com" }],
        url: null,
        to: ["sales@fernbrook.example.com"],
        headerNames: [],
        hasSecret: false,
        sheet: null,
      },
      health: {
        state: "healthy",
        consecutiveFailures: 0,
        lastSuccessAt: ago(4),
        lastFailureAt: null,
        lastAttemptAt: ago(4),
        pendingCount: 0,
        deadLetterCount: 0,
      },
    },
    {
      id: "dst_slack",
      kind: "slack",
      name: "Slack #inbound-leads",
      enabled: true,
      createdAt: ago(60 * 24 * 40),
      defaultNotification: false,
      config: {
        summary: [{ label: "Webhook URL", value: "https://hooks.slack.example.com/services/••••" }],
        url: "https://hooks.slack.example.com/services/T000/B000/XXXX",
        to: [],
        headerNames: [],
        hasSecret: false,
        sheet: null,
      },
      health: {
        state: "healthy",
        consecutiveFailures: 0,
        lastSuccessAt: ago(4),
        lastFailureAt: null,
        lastAttemptAt: ago(4),
        pendingCount: 0,
        deadLetterCount: 0,
      },
    },
  ];
}

export function demoDestination(id: string, now: Date): DestinationListItem | null {
  return demoDestinations(now).find((row) => row.id === id) ?? null;
}

function payloadFor(submissionId: string, attempt: number, sentAt: Date): string {
  const seed = SEEDS.find((entry) => entry.id === submissionId) ?? SEEDS[0];
  return JSON.stringify(
    {
      type: "submission.created",
      delivery: { id: `dlv_${submissionId}_crm`, attempt, sentAt: sentAt.toISOString(), test: false },
      endpoint: { id: seed.endpoint.publicId, name: seed.endpoint.name },
      submission: {
        id: seed.id,
        origin: seed.origin,
        verdict: "awaiting",
        values: seed.values,
      },
    },
    null,
    2,
  );
}

export function demoDeliveryLog(destinationId: string, now: Date): DeliveryLogRow[] {
  const submissions = demoSubmissions(now).filter(
    (row) => row.endpointPublicId === DEMO_REQUEST.publicId,
  );

  const rows: DeliveryLogRow[] = [];
  for (const submission of submissions.slice(0, 6)) {
    const at = submission.submittedAt;
    const failedHere = destinationId === "dst_crm" && submission.publicId === FAILED_SUBMISSION;

    if (failedHere) {
      // Newest first, like the real log: the retry that worked, then the
      // failure it recovered from. Both stay — retries append.
      const retryAt = new Date(at.getTime() + MINUTE);
      rows.push({
        id: `log_${submission.publicId}_2`,
        attempt: 2,
        status: "succeeded",
        responseStatus: 200,
        responseBody: '{"ok":true,"contact_id":"crm_48213"}',
        requestBody: payloadFor(submission.publicId, 2, retryAt),
        requestHeaders: {
          "content-type": "application/json",
          "x-endpoint-signature": "t=…,v1=5d1c…",
        },
        error: null,
        startedAt: retryAt,
        completedAt: new Date(retryAt.getTime() + 600),
        nextRetryAt: null,
        createdAt: retryAt,
        submissionId: submission.publicId,
        submissionPublicId: submission.publicId,
      });
      rows.push({
        id: `log_${submission.publicId}_1`,
        attempt: 1,
        status: "failed",
        responseStatus: 503,
        responseBody: "<html><body><h1>503 Service Unavailable</h1>The server is temporarily down for maintenance.</body></html>",
        requestBody: payloadFor(submission.publicId, 1, at),
        requestHeaders: {
          "content-type": "application/json",
          "x-endpoint-signature": "t=…,v1=a07e…",
        },
        error: describeFailure("target_down", "CRM webhook"),
        startedAt: at,
        completedAt: new Date(at.getTime() + 1_400),
        nextRetryAt: null,
        createdAt: at,
        submissionId: submission.publicId,
        submissionPublicId: submission.publicId,
      });
      continue;
    }

    rows.push({
      id: `log_${destinationId}_${submission.publicId}`,
      attempt: 1,
      status: "succeeded",
      responseStatus: destinationId === "dst_email" ? 202 : 200,
      responseBody: destinationId === "dst_email" ? '{"queued":true}' : destinationId === "dst_slack" ? "ok" : '{"ok":true}',
      requestBody: destinationId === "dst_crm" ? payloadFor(submission.publicId, 1, at) : null,
      requestHeaders: { "content-type": "application/json" },
      error: null,
      startedAt: at,
      completedAt: new Date(at.getTime() + 700),
      nextRetryAt: null,
      createdAt: at,
      submissionId: submission.publicId,
      submissionPublicId: submission.publicId,
    });
  }
  return rows;
}

/** The failure that was flagged and then retried, for the screens that call it out. */
export const DEMO_FAILED_DELIVERY = {
  destinationId: "dst_crm",
  submissionPublicId: FAILED_SUBMISSION,
};
