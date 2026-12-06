import OAuth2Server from "@node-oauth/oauth2-server";

import { readBodyCapped } from "../ingest/body.ts";
import { clientIp, hashIp } from "../ingest/client.ts";
import { isIngestError } from "../ingest/errors.ts";
import { checkRateLimit } from "../ingest/rate-limit.ts";
import { registerOAuthClient, type ClientOptions } from "./clients.ts";
import { AUTHORIZATION_PATH, CONNECTOR_SCOPES, consentCookieName, connectorResource, DEFAULT_CONNECTOR_SCOPES, OAuthProblem, oauthOrigin, REQUEST_TTL_SECONDS, requireResource } from "./config.ts";
import { beginAuthorization } from "./grants.ts";
import { createOAuthServer, revokeOAuthToken } from "./model.ts";

export type OAuthHttpOptions = ClientOptions & { issuer?: string };
const MAX_OAUTH_BODY_BYTES = 32_768;
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, mcp-protocol-version",
  "access-control-expose-headers": "www-authenticate, retry-after",
};

export function oauthJson(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  const output = new Headers({ ...cors, "cache-control": "no-store", pragma: "no-cache" });
  new Headers(headers).forEach((value, key) => output.set(key, value));
  return Response.json(body, { status, headers: output });
}

export function oauthPreflight(): Response { return new Response(null, { status: 204, headers: cors }); }

export function oauthChallenge(issuer?: string, scope?: string): string {
  const metadata = `${oauthOrigin(issuer)}/.well-known/oauth-protected-resource/api/mcp/connector`;
  return `Bearer resource_metadata="${metadata}", scope="${scope ?? DEFAULT_CONNECTOR_SCOPES.join(" ")}"${scope ? ', error="insufficient_scope"' : ""}`;
}

export function resourceMetadata(issuer?: string) {
  return { resource: connectorResource(issuer), authorization_servers: [oauthOrigin(issuer)],
    scopes_supported: DEFAULT_CONNECTOR_SCOPES, bearer_methods_supported: ["header"], resource_name: "Endpoint Forms" };
}

export function authorizationMetadata(issuer?: string) {
  const origin = oauthOrigin(issuer);
  return {
    issuer: origin, authorization_endpoint: `${origin}${AUTHORIZATION_PATH}`,
    token_endpoint: `${origin}/api/oauth/token`, registration_endpoint: `${origin}/api/oauth/register`,
    revocation_endpoint: `${origin}/api/oauth/revoke`, token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"], response_types_supported: ["code"],
    response_modes_supported: ["query"], grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"], scopes_supported: CONNECTOR_SCOPES,
    client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true,
  };
}

function limit(request: Request, route: string, perMinute: number) {
  const ip = hashIp(clientIp(request.headers));
  const result = checkRateLimit(`oauth:${route}`, ip ? `oauth:${route}:${ip}` : null,
    { windowMs: 60_000, endpoint: 600, ip: perMinute, endpointIp: perMinute });
  if (!result.allowed) throw new OAuthProblem("rate_limited", "Too many authorization requests. Try again in a minute.", 429);
}

async function readOAuthBody(request: Request): Promise<Uint8Array> {
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_OAUTH_BODY_BYTES) throw new OAuthProblem("invalid_request", "The authorization request is too large.", 413);
  const bytes = await readBodyCapped(request);
  if (bytes.byteLength > MAX_OAUTH_BODY_BYTES) throw new OAuthProblem("invalid_request", "The authorization request is too large.", 413);
  return bytes;
}

async function formBody(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/x-www-form-urlencoded") {
    throw new OAuthProblem("invalid_request", "Send application/x-www-form-urlencoded data.");
  }
  const bytes = await readOAuthBody(request);
  const parameters = new URLSearchParams(new TextDecoder().decode(bytes));
  if (new Set(parameters.keys()).size !== [...parameters.keys()].length) throw new OAuthProblem("invalid_request", "Send each authorization parameter once.");
  return { body: Object.fromEntries(parameters), bytes };
}

export function oauthError(error: unknown): Response {
  if (isIngestError(error)) return oauthJson({ error: "invalid_request", error_description: error.message }, error.status, error.headers);
  if (error instanceof OAuthProblem) return oauthJson({ error: error.code, error_description: error.message }, error.status,
    error.status === 429 ? { "retry-after": "60" } : {});
  if (error instanceof OAuth2Server.OAuthError && error.code < 500) {
    return oauthJson({ error: error.name, error_description: error.message }, error.code);
  }
  return oauthJson({ error: "server_error", error_description: "Authorization could not be completed. Start again from your AI app." }, 500);
}

export async function handleOAuthRegistration(request: Request): Promise<Response> {
  try {
    limit(request, "register", 10);
    if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") throw new OAuthProblem("invalid_request", "Send JSON client metadata.");
    let input: unknown;
    try { input = JSON.parse(new TextDecoder().decode(await readOAuthBody(request))); }
    catch (error) { if (error instanceof OAuthProblem || isIngestError(error)) throw error; throw new OAuthProblem("invalid_request", "Send valid JSON client metadata."); }
    const client = await registerOAuthClient(input);
    return oauthJson({ client_id: client.clientId, client_name: client.name, redirect_uris: client.redirectUris,
      grant_types: client.grantTypes, response_types: ["code"], token_endpoint_auth_method: "none" }, 201);
  } catch (error) { return oauthError(error); }
}

export async function handleOAuthAuthorization(request: Request, options: OAuthHttpOptions = {}): Promise<Response> {
  try {
    limit(request, "authorize", 30);
    const pending = await beginAuthorization(new URL(request.url).searchParams, options.issuer, options);
    const secure = oauthOrigin(options.issuer).startsWith("https:");
    return new Response(null, { status: 302, headers: {
      location: `${oauthOrigin(options.issuer)}/connect/${pending.id}`, "cache-control": "no-store", "referrer-policy": "no-referrer",
      "set-cookie": `${consentCookieName(pending.id, options.issuer)}=${pending.browserSecret}; Path=/; Max-Age=${REQUEST_TTL_SECONDS}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
    } });
  } catch (error) { return oauthError(error); }
}

export async function handleOAuthToken(request: Request, options: OAuthHttpOptions = {}): Promise<Response> {
  try {
    limit(request, "token", 120);
    const { body, bytes } = await formBody(request);
    const resource = requireResource(body.resource, options.issuer);
    if (!body.client_id || body.client_id.length > 2048 || request.headers.has("authorization") || body.client_secret) throw new OAuthProblem("invalid_client", "Use public-client PKCE with client_id in the request body.", 401);
    const response = new OAuth2Server.Response();
    await createOAuthServer(resource, body.client_id).token(new OAuth2Server.Request({
      method: "POST", query: {}, body, headers: { "content-type": "application/x-www-form-urlencoded", "content-length": String(bytes.byteLength) },
    }), response);
    return oauthJson(response.body, response.status ?? 200, response.headers);
  } catch (error) { return oauthError(error); }
}

export async function handleOAuthRevocation(request: Request, options: OAuthHttpOptions = {}): Promise<Response> {
  try {
    limit(request, "revoke", 60);
    const { body } = await formBody(request);
    if (!body.token || !body.client_id || body.client_id.length > 2048) throw new OAuthProblem("invalid_request", "token and client_id are required.");
    if (request.headers.has("authorization") || body.client_secret) throw new OAuthProblem("invalid_client", "Use public-client revocation with client_id in the request body.", 401);
    await revokeOAuthToken(body.token, body.client_id, connectorResource(options.issuer));
    return oauthJson({});
  } catch (error) { return oauthError(error); }
}
