import OAuth2Server from "@node-oauth/oauth2-server";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";

import { unsafeDb } from "../../db/client.ts";
import { newId } from "../../db/ids.ts";
import { withWorkspace } from "../../db/scoped.ts";
import { oauthCredentials } from "../../db/schema.ts";
import type { AccountCaller } from "../account/auth.ts";
import { findOAuthClient, type OAuthClient } from "./clients.ts";
import { newOAuthSecret, OAuthProblem, secretHash } from "./config.ts";
import { activeGrant, revokeOAuthGrant } from "./grants.ts";

type CredentialKind = "code" | "access" | "refresh";
const prefixes = { code: "efa", access: "efo", refresh: "efr" };

async function readCredential(raw: string, kind: CredentialKind, resource: string, clientId?: string) {
  if (!new RegExp(`^${prefixes[kind]}\\.[A-Za-z0-9_-]{43}$`).test(raw)) return null;
  const [credential] = await unsafeDb.select().from(oauthCredentials)
    .where(and(eq(oauthCredentials.secretHash, secretHash(raw)), eq(oauthCredentials.kind, kind))).limit(1);
  if (!credential) return null;
  const record = await activeGrant(credential.grantId, resource);
  if (!record || (clientId && record.client.clientId !== clientId)) return null;
  if (credential.scopes.some((scope) => !record.grant.scopes.includes(scope))) return null;
  if (credential.consumedAt) {
    if (kind !== "access") await revokeOAuthGrant(credential.workspaceId, credential.grantId);
    return null;
  }
  if (credential.expiresAt <= new Date()) return null;
  return { ...record, credential };
}

function libraryClient(row: OAuthClient): OAuth2Server.Client {
  return { id: row.clientId, redirectUris: row.redirectUris, grants: row.grantTypes };
}

export async function authenticateOAuthAccess(raw: string | null, resource: string): Promise<AccountCaller> {
  const record = raw ? await readCredential(raw, "access", resource) : null;
  if (!record) throw new OAuthProblem("invalid_token", "Connect your Endpoint Forms account again.", 401);
  return {
    keyId: record.grant.id, workspaceId: record.grant.workspaceId, workspaceSlug: record.workspaceSlug,
    scopes: record.credential.scopes, createdByUserId: record.grant.userId,
  };
}

export function createOAuthServer(resource: string, clientId: string) {
  async function grantFor(user: OAuth2Server.User) {
    if (!z.uuid().safeParse(user.grantId).success) return null;
    const record = await activeGrant(String(user.grantId), resource);
    return record?.client.clientId === clientId ? record : null;
  }

  async function consume(raw: string, kind: CredentialKind, user: OAuth2Server.User) {
    const record = await grantFor(user);
    if (!record) return false;
    const claimed = await withWorkspace(record.grant.workspaceId, (ws) => ws.tx.update(oauthCredentials)
      .set({ consumedAt: new Date() })
      .where(ws.where(oauthCredentials, eq(oauthCredentials.grantId, record.grant.id),
        eq(oauthCredentials.secretHash, secretHash(raw)), eq(oauthCredentials.kind, kind),
        isNull(oauthCredentials.consumedAt), gt(oauthCredentials.expiresAt, new Date())))
      .returning({ id: oauthCredentials.id }));
    if (claimed.length === 1) return true;
    await revokeOAuthGrant(record.grant.workspaceId, record.grant.id);
    return false;
  }

  const model: OAuth2Server.AuthorizationCodeModel & OAuth2Server.RefreshTokenModel = {
    async getClient(id, secret) {
      if (id !== clientId || secret) return false;
      const row = await findOAuthClient(id);
      return row ? libraryClient(row) : false;
    },
    async generateAuthorizationCode() { return newOAuthSecret("efa"); },
    async generateAccessToken() { return newOAuthSecret("efo"); },
    async generateRefreshToken() { return newOAuthSecret("efr"); },
    async validateScope(user, client, requested) {
      const record = await grantFor(user);
      const scopes = requested ?? record?.grant.scopes;
      return record && client.id === clientId && scopes?.length && scopes.every((scope) => record.grant.scopes.includes(scope)) ? scopes : false;
    },
    async verifyScope(token, scopes) { return scopes.every((scope) => token.scope?.includes(scope)); },
    async saveAuthorizationCode(code, client, user) {
      const record = await grantFor(user);
      if (!record || client.id !== clientId || code.codeChallengeMethod !== "S256" || !code.codeChallenge ||
          !code.scope?.every((scope) => record.grant.scopes.includes(scope))) return false;
      await withWorkspace(record.grant.workspaceId, (ws) => ws.tx.insert(oauthCredentials).values({
        id: newId(), workspaceId: record.grant.workspaceId, grantId: record.grant.id, kind: "code",
        secretHash: secretHash(code.authorizationCode), redirectUri: code.redirectUri,
        codeChallenge: code.codeChallenge, expiresAt: code.expiresAt, scopes: code.scope ?? [],
      }));
      return { ...code, client, user };
    },
    async getAuthorizationCode(raw) {
      const record = await readCredential(raw, "code", resource, clientId);
      if (!record?.credential.redirectUri || !record.credential.codeChallenge) return false;
      return {
        authorizationCode: raw, expiresAt: record.credential.expiresAt,
        redirectUri: record.credential.redirectUri, codeChallenge: record.credential.codeChallenge,
        codeChallengeMethod: "S256", scope: record.credential.scopes,
        client: libraryClient(record.client), user: { grantId: record.grant.id },
      };
    },
    async revokeAuthorizationCode(code) { return consume(code.authorizationCode, "code", code.user); },
    async getRefreshToken(raw) {
      const record = await readCredential(raw, "refresh", resource, clientId);
      return record ? { refreshToken: raw, refreshTokenExpiresAt: record.credential.expiresAt,
        scope: record.credential.scopes, client: libraryClient(record.client), user: { grantId: record.grant.id } } : false;
    },
    async revokeToken(token) { return consume(token.refreshToken, "refresh", token.user); },
    async getAccessToken(raw) {
      const record = await readCredential(raw, "access", resource);
      return record ? { accessToken: raw, accessTokenExpiresAt: record.credential.expiresAt,
        scope: record.credential.scopes, client: libraryClient(record.client), user: { grantId: record.grant.id } } : false;
    },
    async saveToken(token, client, user) {
      const record = await grantFor(user);
      const parsedScopes = z.array(z.string()).nonempty().safeParse(token.scope);
      if (!record || client.id !== clientId || !parsedScopes.success || !parsedScopes.data.every((scope) => record.grant.scopes.includes(scope))) return false;
      const scopes = parsedScopes.data;
      const accessTokenExpiresAt = new Date(Math.min(token.accessTokenExpiresAt?.getTime() ?? Date.now() + 3600_000, record.grant.expiresAt.getTime()));
      const refreshToken = record.client.grantTypes.includes("refresh_token") ? token.refreshToken : undefined;
      const refreshTokenExpiresAt = new Date(Math.min(token.refreshTokenExpiresAt?.getTime() ?? Date.now() + 14 * 86400_000, record.grant.expiresAt.getTime()));
      await withWorkspace(record.grant.workspaceId, async (ws) => {
        await ws.tx.insert(oauthCredentials).values([
          { id: newId(), workspaceId: record.grant.workspaceId, grantId: record.grant.id, kind: "access", secretHash: secretHash(token.accessToken), expiresAt: accessTokenExpiresAt, scopes },
          ...(refreshToken ? [{ id: newId(), workspaceId: record.grant.workspaceId, grantId: record.grant.id, kind: "refresh", secretHash: secretHash(refreshToken), expiresAt: refreshTokenExpiresAt, scopes }] : []),
        ]);
      });
      return { accessToken: token.accessToken, accessTokenExpiresAt, scope: scopes,
        ...(refreshToken ? { refreshToken, refreshTokenExpiresAt } : {}), client, user };
    },
  };
  return new OAuth2Server({
    model, requirePKCE: true, allowEmptyState: true,
    authorizationCodeLifetime: 300, accessTokenLifetime: 3600, refreshTokenLifetime: 14 * 86400,
    requireClientAuthentication: { authorization_code: false, refresh_token: false },
    alwaysIssueNewRefreshToken: true,
  });
}

export async function revokeOAuthToken(raw: string, clientId: string, resource: string): Promise<void> {
  const record = await readCredential(raw, "access", resource, clientId) ?? await readCredential(raw, "refresh", resource, clientId);
  if (record) await revokeOAuthGrant(record.grant.workspaceId, record.grant.id);
}
