import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const CONNECTOR_SCOPES = ["endpoints:read", "endpoints:write", "submissions:read"] as const;
export const DEFAULT_CONNECTOR_SCOPES = ["endpoints:read", "endpoints:write"];
export const CONNECTOR_PATH = "/api/mcp/connector";
export const AUTHORIZATION_PATH = "/api/oauth/authorize";
export const REQUEST_TTL_SECONDS = 20 * 60;
export const GRANT_TTL_SECONDS = 30 * 24 * 60 * 60;

export class OAuthProblem extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function oauthOrigin(issuer = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.endpointforms.com"): string {
  const url = new URL(issuer);
  if (url.username || url.password || url.search || url.hash || !["", "/"].includes(url.pathname)) {
    throw new Error("The OAuth issuer must be an origin without a path or credentials.");
  }
  if (url.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && url.protocol === "http:" && isLoopback(url.hostname))) {
    throw new Error("The OAuth issuer must use HTTPS.");
  }
  return url.origin;
}

export function connectorResource(issuer?: string): string {
  return `${oauthOrigin(issuer)}${CONNECTOR_PATH}`;
}

export function requireResource(value: unknown, issuer?: string): string {
  const expected = connectorResource(issuer);
  try {
    if (typeof value === "string" && new URL(value).href === expected) return expected;
  } catch {}
  throw new OAuthProblem("invalid_target", "resource must identify this Endpoint Forms connector.");
}

export function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1" || hostname === "[::1]";
}

export function validRedirectUri(value: string): boolean {
  try {
    const url = new URL(value);
    return value.length <= 2048 && !url.username && !url.password && !url.hash &&
      (url.protocol === "https:" || (url.protocol === "http:" && isLoopback(url.hostname)));
  } catch {
    return false;
  }
}

export function parseConnectorScopes(value?: string): string[] {
  const scopes = value === undefined ? DEFAULT_CONNECTOR_SCOPES : [...new Set(value.split(" ").filter(Boolean))];
  if (scopes.length === 0 || scopes.some((scope) => !(CONNECTOR_SCOPES as readonly string[]).includes(scope))) {
    throw new OAuthProblem("invalid_scope", "Request only endpoints:read, endpoints:write or submissions:read.");
  }
  return [...scopes];
}

export function secretHash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function secretMatches(value: string, expectedHash: string): boolean {
  const actual = Buffer.from(secretHash(value), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function newOAuthSecret(prefix: string): string {
  return `${prefix}.${randomBytes(32).toString("base64url")}`;
}

export function consentCookieName(id: string, issuer?: string): string {
  return `${oauthOrigin(issuer).startsWith("https:") ? "__Host-" : ""}ef-oauth-${id}`;
}
