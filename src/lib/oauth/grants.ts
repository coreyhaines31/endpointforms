import { randomBytes } from "node:crypto";
import { and, eq, gt, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { unsafeDb } from "../../db/client.ts";
import { newId } from "../../db/ids.ts";
import { withWorkspace } from "../../db/scoped.ts";
import { memberships, oauthClients, oauthGrants, oauthRequests, users, workspaces } from "../../db/schema.ts";
import { defaultWorkspaceName } from "../account/onboarding.ts";
import { suggestSlug } from "../workspaces/slug.ts";
import { listWorkspacesForUser } from "../workspaces/queries.ts";
import { resolveOAuthClient, type ClientOptions } from "./clients.ts";
import { GRANT_TTL_SECONDS, newOAuthSecret, OAuthProblem, parseConnectorScopes, REQUEST_TTL_SECONDS, requireResource, secretHash, secretMatches } from "./config.ts";

const authorizationSchema = z.strictObject({
  response_type: z.literal("code"),
  client_id: z.string().min(1).max(2048),
  redirect_uri: z.string().min(1).max(2048),
  resource: z.string().min(1).max(2048),
  code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code_challenge_method: z.literal("S256"),
  state: z.string().max(1024).optional(),
  scope: z.string().max(512).optional(),
  response_mode: z.literal("query").optional(),
  prompt: z.literal("consent").optional(),
});
export type AuthorizationParameters = z.infer<typeof authorizationSchema>;

export async function beginAuthorization(parameters: URLSearchParams, issuer?: string, options: ClientOptions = {}) {
  const parsed = authorizationSchema.safeParse(Object.fromEntries(parameters));
  if (!parsed.success || [...new Set(parameters.keys())].length !== [...parameters.keys()].length) {
    throw new OAuthProblem("invalid_request", "Use an authorization code request with PKCE S256, a registered redirect and this connector's resource.");
  }
  const query = parsed.data;
  query.resource = requireResource(query.resource, issuer);
  query.scope = parseConnectorScopes(query.scope).join(" ");
  const client = await resolveOAuthClient(query.client_id, options);
  if (!client.redirectUris.includes(query.redirect_uri)) throw new OAuthProblem("invalid_request", "The redirect URI is not registered for this client.");
  const id = newId();
  const browserSecret = newOAuthSecret("efb");
  await unsafeDb.insert(oauthRequests).values({
    id, clientId: client.id, parameters: query, browserHash: secretHash(browserSecret),
    expiresAt: new Date(Date.now() + REQUEST_TTL_SECONDS * 1000),
  });
  return { id, browserSecret };
}

export async function readAuthorization(id: string, browserSecret: string | undefined) {
  if (!z.uuid().safeParse(id).success || !browserSecret) throw new OAuthProblem("invalid_request", "This connection request has expired. Start again from your AI app.");
  const [row] = await unsafeDb.select({ request: oauthRequests, client: oauthClients }).from(oauthRequests)
    .innerJoin(oauthClients, eq(oauthClients.id, oauthRequests.clientId))
    .where(and(eq(oauthRequests.id, id), isNull(oauthRequests.consumedAt), gt(oauthRequests.expiresAt, new Date()))).limit(1);
  if (!row || !secretMatches(browserSecret, row.request.browserHash)) {
    throw new OAuthProblem("invalid_request", "This connection request has expired. Start again from your AI app.");
  }
  return { ...row, parameters: authorizationSchema.parse(row.request.parameters) };
}

export async function approveAuthorization(
  id: string, browserSecret: string, userId: string,
  input: { workspace?: string; companyName?: string }, issuer?: string,
) {
  await readAuthorization(id, browserSecret);
  return unsafeDb.transaction(async (tx) => {
    const [pending] = await tx.select().from(oauthRequests).where(and(eq(oauthRequests.id, id), isNull(oauthRequests.consumedAt), gt(oauthRequests.expiresAt, new Date()))).for("update");
    if (!pending || !secretMatches(browserSecret, pending.browserHash)) throw new OAuthProblem("invalid_request", "This connection request has already ended.");
    const parameters = authorizationSchema.parse(pending.parameters);
    parameters.resource = requireResource(parameters.resource, issuer);
    const scopes = parseConnectorScopes(parameters.scope);

    // The user lock serializes first-workspace creation across concurrent consent windows.
    const [user] = await tx.select({ id: users.id, email: users.email, verified: users.emailVerified }).from(users).where(eq(users.id, userId)).for("update");
    if (!user?.verified) throw new OAuthProblem("access_denied", "Verify your email before connecting an AI app.", 403);
    const existing = await tx.select({ id: workspaces.id, slug: workspaces.slug, role: memberships.role }).from(memberships)
      .innerJoin(workspaces, eq(workspaces.id, memberships.workspaceId)).where(eq(memberships.userId, userId));
    const owned = existing.filter((entry) => entry.role === "owner");
    let workspace = input.workspace ? owned.find((entry) => entry.slug === input.workspace) : owned.length === 1 ? owned[0] : undefined;
    if (!workspace && existing.length > 0) throw new OAuthProblem("access_denied", "Choose a workspace you own. Workspace members cannot authorize connectors.", 403);
    if (!workspace) {
      const name = input.companyName?.trim() || defaultWorkspaceName(user.email);
      if (name.length > 120) throw new OAuthProblem("invalid_request", "Use a workspace name of at most 120 characters.");
      if (input.workspace) throw new OAuthProblem("access_denied", "Choose one of your own workspaces.", 403);
      const workspaceId = newId();
      const slug = `${(suggestSlug(name) || "workspace").slice(0, 48)}-${randomBytes(6).toString("hex")}`;
      await tx.execute(sql`select set_config('app.workspace_id', ${workspaceId}, true)`);
      await tx.insert(workspaces).values({ id: workspaceId, slug, name });
      await tx.insert(memberships).values({ id: newId(), workspaceId, userId, role: "owner" });
      workspace = { id: workspaceId, slug, role: "owner" };
    }
    await tx.execute(sql`select set_config('app.workspace_id', ${workspace.id}, true)`);
    const [grant] = await tx.insert(oauthGrants).values({
      id: newId(), workspaceId: workspace.id, userId, clientId: pending.clientId,
      resource: parameters.resource, scopes, expiresAt: new Date(Date.now() + GRANT_TTL_SECONDS * 1000),
    }).returning();
    await tx.update(oauthRequests).set({ consumedAt: new Date() }).where(eq(oauthRequests.id, id));
    return { grant, parameters };
  });
}

export async function denyAuthorization(id: string, browserSecret: string) {
  const pending = await readAuthorization(id, browserSecret);
  const rows = await unsafeDb.update(oauthRequests).set({ consumedAt: new Date() })
    .where(and(eq(oauthRequests.id, id), isNull(oauthRequests.consumedAt), gt(oauthRequests.expiresAt, new Date()))).returning({ id: oauthRequests.id });
  if (!rows.length) throw new OAuthProblem("invalid_request", "This connection request has already ended.");
  return pending.parameters;
}

/** Authentication resolves the workspace before a scoped application query can run. */
export async function activeGrant(id: string, resource: string) {
  const [row] = await unsafeDb.select({
    grant: oauthGrants, workspaceSlug: workspaces.slug, client: oauthClients,
  }).from(oauthGrants)
    .innerJoin(workspaces, eq(workspaces.id, oauthGrants.workspaceId))
    .innerJoin(oauthClients, eq(oauthClients.id, oauthGrants.clientId))
    .innerJoin(users, eq(users.id, oauthGrants.userId))
    .innerJoin(memberships, and(eq(memberships.workspaceId, oauthGrants.workspaceId), eq(memberships.userId, oauthGrants.userId)))
    .where(and(eq(oauthGrants.id, id), eq(oauthGrants.resource, resource), isNull(oauthGrants.revokedAt),
      gt(oauthGrants.expiresAt, new Date()), eq(memberships.role, "owner"), isNotNull(users.emailVerified))).limit(1);
  return row ?? null;
}

export async function revokeOAuthGrant(workspaceId: string, grantId: string): Promise<boolean> {
  if (!z.uuid().safeParse(grantId).success) return false;
  return withWorkspace(workspaceId, async (ws) => {
    const rows = await ws.tx.update(oauthGrants).set({ revokedAt: new Date() })
      .where(ws.where(oauthGrants, eq(oauthGrants.id, grantId))).returning({ id: oauthGrants.id });
    return rows.length === 1;
  });
}

export async function listOAuthGrants(workspaceId: string) {
  return withWorkspace(workspaceId, (ws) => ws.tx.select({
    id: oauthGrants.id, client: oauthClients.name, clientId: oauthClients.clientId,
    scopes: oauthGrants.scopes, expiresAt: oauthGrants.expiresAt, createdAt: oauthGrants.createdAt, authorizedBy: users.email,
  }).from(oauthGrants).innerJoin(oauthClients, eq(oauthClients.id, oauthGrants.clientId)).innerJoin(users, eq(users.id, oauthGrants.userId))
    .where(ws.where(oauthGrants, isNull(oauthGrants.revokedAt), gt(oauthGrants.expiresAt, new Date()))));
}

export async function oauthConsentAccount(userId: string) {
  const [user] = await unsafeDb.select({ verified: users.emailVerified }).from(users).where(eq(users.id, userId)).limit(1);
  return { verified: Boolean(user?.verified), memberships: await listWorkspacesForUser(userId) };
}
