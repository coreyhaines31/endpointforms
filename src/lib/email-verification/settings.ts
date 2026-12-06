import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import { newId } from "../../db/ids.ts";
import { endpointEmailPolicies, endpoints } from "../../db/schema.ts";
import { withWorkspace } from "../../db/scoped.ts";
import { decrypt, encrypt } from "../crypto/encrypt.ts";
import type { EmailVerificationSettings } from "./types.ts";

export const emailPolicyInput = z.strictObject({
  enabled: z.boolean(),
  fieldKey: z.string().trim().min(1).max(120).regex(/^[^\x00-\x1f\x7f]+$/),
  blockInvalid: z.boolean(),
  apiKey: z.string().trim().max(512).regex(/^\S*$/).optional(),
  removeApiKey: z.boolean().optional(),
});

export async function getEmailSettings(workspaceId: string, endpointId: string): Promise<EmailVerificationSettings> {
  return withWorkspace(workspaceId, async (ws) => {
    const [row] = await ws.tx.select({ enabled: endpointEmailPolicies.enabled, fieldKey: endpointEmailPolicies.fieldKey, blockInvalid: endpointEmailPolicies.blockInvalid, encryptedApiKey: endpointEmailPolicies.encryptedApiKey })
      .from(endpointEmailPolicies).where(ws.where(endpointEmailPolicies, eq(endpointEmailPolicies.endpointId, endpointId))).limit(1);
    return row ? { enabled: row.enabled, fieldKey: row.fieldKey, blockInvalid: row.blockInvalid, hasApiKey: Boolean(row.encryptedApiKey) } : { enabled: false, fieldKey: "email", blockInvalid: false, hasApiKey: false };
  });
}

export async function saveEmailSettings(workspaceId: string, endpointPublicId: string, input: z.input<typeof emailPolicyInput>): Promise<boolean> {
  const value = emailPolicyInput.parse(input);
  return withWorkspace(workspaceId, async (ws) => {
    const [endpoint] = await ws.tx.select({ id: endpoints.id }).from(endpoints)
      .where(ws.where(endpoints, eq(endpoints.publicId, endpointPublicId))).for("update").limit(1);
    if (!endpoint) return false;
    const [prior] = await ws.tx.select().from(endpointEmailPolicies)
      .where(ws.where(endpointEmailPolicies, eq(endpointEmailPolicies.endpointId, endpoint.id))).limit(1);
    let sameKey = !value.apiKey && !value.removeApiKey;
    if (value.apiKey && prior?.encryptedApiKey && !value.removeApiKey) {
      try { sameKey = decrypt(prior.encryptedApiKey, workspaceId) === value.apiKey; } catch { sameKey = false; }
    }
    if (prior && prior.enabled === value.enabled && prior.fieldKey === value.fieldKey && prior.blockInvalid === value.blockInvalid && sameKey) return true;
    const encryptedApiKey = value.removeApiKey ? null : value.apiKey ? encrypt(value.apiKey, workspaceId) : prior?.encryptedApiKey ?? null;
    if (value.enabled && !encryptedApiKey) throw new Error("Add a Truelist API key before enabling verification.");
    await ws.tx.insert(endpointEmailPolicies).values({ id: newId(), workspaceId, endpointId: endpoint.id, enabled: value.enabled, fieldKey: value.fieldKey, blockInvalid: value.blockInvalid, encryptedApiKey })
      .onConflictDoUpdate({ target: endpointEmailPolicies.endpointId, set: { enabled: value.enabled, fieldKey: value.fieldKey, blockInvalid: value.blockInvalid, encryptedApiKey, revision: sql`${endpointEmailPolicies.revision} + 1`, updatedAt: new Date() } });
    return true;
  });
}
