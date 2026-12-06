import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";

import { unsafeDb } from "../../db/client.ts";
import { endpointEmailPolicies, submissions } from "../../db/schema.ts";
import { withWorkspace } from "../../db/scoped.ts";
import { decrypt } from "../crypto/encrypt.ts";
import { verifyEmail } from "./client.ts";
import { publicEmailVerification, type EmailVerification, type EmailVerificationState } from "./types.ts";

const LEASE_MS = 90_000;
const RECOVER_AFTER_MS = 30_000;

type Prepared = { busy: true } | { busy: false; assessment: EmailVerification | null; leaseId: string | null };

export async function prepareEmailDelivery(
  workspaceId: string,
  submissionPublicId: string,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<Prepared> {
  const claim = await withWorkspace(workspaceId, async (ws) => {
    const [row] = await ws.tx.select({ id: submissions.id, endpointId: submissions.endpointId, state: submissions.emailVerification, values: submissions.values })
      .from(submissions).where(ws.where(submissions, eq(submissions.publicId, submissionPublicId))).for("update").limit(1);
    if (!row?.state) return null;
    if (row.state.leaseUntil && Date.parse(row.state.leaseUntil) > Date.now()) return "busy" as const;
    const state: EmailVerificationState = { ...row.state, leaseId: randomUUID(), leaseUntil: new Date(Date.now() + LEASE_MS).toISOString() };
    let apiKey: string | null = null;
    if (state.status === "pending") {
      const [policy] = await ws.tx.select().from(endpointEmailPolicies)
        .where(ws.where(endpointEmailPolicies, eq(endpointEmailPolicies.endpointId, row.endpointId))).limit(1);
      if (!policy?.enabled || policy.revision !== state.policyRevision) {
        Object.assign(state, { status: "unknown", reason: "settings_changed", checkedAt: new Date().toISOString() });
      } else {
        apiKey = policy.encryptedApiKey;
      }
    }
    await ws.tx.update(submissions).set({ emailVerification: state }).where(ws.where(submissions, eq(submissions.id, row.id)));
    const values = row.values && typeof row.values === "object" && !Array.isArray(row.values) ? row.values as Record<string, unknown> : {};
    return { state, value: Object.hasOwn(values, state.fieldKey) ? values[state.fieldKey] : null, apiKey };
  });
  if (claim === "busy") return { busy: true };
  if (!claim) return { busy: false, assessment: null, leaseId: null };
  const state = claim.state;
  if (state.status === "pending") {
    let result = { status: "unknown", reason: "unavailable" } as Awaited<ReturnType<typeof verifyEmail>>;
    try {
      const key = claim.apiKey ? decrypt(claim.apiKey, workspaceId) : null;
      if (key) result = await verifyEmail(claim.value, key, options);
    } catch { /* An unavailable key must not hold a lead. */ }
    Object.assign(state, result, { checkedAt: new Date().toISOString(), deliveryHeld: result.status === "invalid" && state.blockInvalid });
    const saved = await withWorkspace(workspaceId, (ws) => ws.tx.update(submissions).set({ emailVerification: state })
      .where(ws.where(submissions, eq(submissions.publicId, submissionPublicId), sql`${submissions.emailVerification}->>'leaseId' = ${state.leaseId}`)).returning({ id: submissions.id }));
    if (!saved.length) return { busy: true };
  }
  return { busy: false, assessment: publicEmailVerification(state), leaseId: state.leaseId ?? null };
}

export async function finishEmailDelivery(workspaceId: string, submissionPublicId: string, leaseId: string | null, completed: boolean): Promise<void> {
  if (!leaseId) return;
  await withWorkspace(workspaceId, async (ws) => {
    const [row] = await ws.tx.select({ state: submissions.emailVerification }).from(submissions)
      .where(ws.where(submissions, eq(submissions.publicId, submissionPublicId))).for("update").limit(1);
    if (!row?.state || row.state.leaseId !== leaseId) return;
    const state = { ...row.state, dispatched: row.state.dispatched || completed };
    delete state.leaseId;
    delete state.leaseUntil;
    await ws.tx.update(submissions).set({ emailVerification: state }).where(ws.where(submissions, eq(submissions.publicId, submissionPublicId)));
  });
}

function pendingBefore(now: Date) {
  return sql`${submissions.emailVerification}->>'dispatched' = 'false' and ${submissions.createdAt} < ${new Date(now.getTime() - RECOVER_AFTER_MS).toISOString()}::timestamptz and (${submissions.emailVerification}->>'leaseUntil' is null or (${submissions.emailVerification}->>'leaseUntil')::timestamptz < ${now.toISOString()}::timestamptz)`;
}

export async function emailDeliveryWorkspaces(now: Date, limit: number): Promise<string[]> {
  const rows = await unsafeDb.selectDistinct({ workspaceId: submissions.workspaceId }).from(submissions).where(pendingBefore(now)).limit(limit);
  return rows.map((row) => row.workspaceId);
}

export async function pendingEmailDeliveries(workspaceId: string, options: { now?: Date; endpointId?: string; limit?: number } = {}): Promise<string[]> {
  return withWorkspace(workspaceId, async (ws) => {
    const rows = await ws.tx.select({ publicId: submissions.publicId }).from(submissions)
      .where(ws.where(submissions, pendingBefore(options.now ?? new Date()), options.endpointId ? eq(submissions.endpointId, options.endpointId) : undefined))
      .orderBy(submissions.createdAt).limit(options.limit ?? 5);
    return rows.map((row) => row.publicId);
  });
}
