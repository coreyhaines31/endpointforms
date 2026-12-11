import { eq } from "drizzle-orm";
import { z } from "zod";

import { unsafeDb } from "../../db/client.ts";
import { newId } from "../../db/ids.ts";
import { oauthClients } from "../../db/schema.ts";
import { createPinnedFetch } from "../net/pinned-fetch.ts";
import { isPrivateHost } from "../net/private-address.ts";
import { newOAuthSecret, OAuthProblem, validRedirectUri } from "./config.ts";

const metadataSchema = z.object({
  client_name: z.string().trim().min(1).max(120).optional(),
  redirect_uris: z.array(z.string().refine(validRedirectUri)).min(1).max(10),
  grant_types: z.array(z.enum(["authorization_code", "refresh_token"])).min(1).optional(),
  response_types: z.array(z.literal("code")).length(1).optional(),
  token_endpoint_auth_method: z.string().optional(),
  token_endpoint_auth_methods_supported: z.array(z.string()).optional(),
});

export type OAuthClient = typeof oauthClients.$inferSelect;
export type ClientOptions = { fetchImpl?: typeof fetch };
const fetchMetadata = createPinnedFetch({ maxBytes: 65_537 });

export async function registerOAuthClient(input: unknown): Promise<OAuthClient> {
  const parsed = metadataSchema.safeParse(input);
  if (!parsed.success || (parsed.data.token_endpoint_auth_method ?? "none") !== "none") {
    throw new OAuthProblem("invalid_client_metadata", "Use HTTPS (or loopback) redirects, authorization_code and public-client PKCE authentication.");
  }
  if (parsed.data.grant_types && !parsed.data.grant_types.includes("authorization_code")) {
    throw new OAuthProblem("invalid_client_metadata", "authorization_code is required.");
  }
  const [row] = await unsafeDb.insert(oauthClients).values({
    id: newId(), clientId: newOAuthSecret("efc"), name: parsed.data.client_name ?? "MCP client",
    redirectUris: parsed.data.redirect_uris,
    grantTypes: parsed.data.grant_types ?? ["authorization_code", "refresh_token"],
  }).returning();
  return row;
}

export async function findOAuthClient(clientId: string): Promise<OAuthClient | null> {
  const [row] = await unsafeDb.select().from(oauthClients).where(eq(oauthClients.clientId, clientId)).limit(1);
  return row ?? null;
}

export async function resolveOAuthClient(clientId: string, options: ClientOptions = {}): Promise<OAuthClient> {
  if (clientId.length > 2048) throw new OAuthProblem("invalid_client", "The client identifier is invalid.");
  const existing = await findOAuthClient(clientId);
  if (existing && (!existing.metadataExpiresAt || existing.metadataExpiresAt > new Date())) return existing;
  let url: URL;
  try { url = new URL(clientId); } catch {
    throw new OAuthProblem("invalid_client", "Register this client or use an HTTPS client metadata URL.");
  }
  if (url.protocol !== "https:" || url.pathname === "/" || url.username || url.password || url.hash || isPrivateHost(url.hostname)) {
    throw new OAuthProblem("invalid_client", "Client metadata must be a public HTTPS document URL.");
  }

  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      (options.fetchImpl ?? fetchMetadata)(url, { redirect: "manual", signal: abort.signal, headers: { accept: "application/json" } }),
      new Promise<never>((_resolve, reject) => { timer = setTimeout(() => { abort.abort(); reject(new Error("timeout")); }, 5000); }),
    ]);
    const type = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    if (!response.ok || !(type === "application/json" || type?.endsWith("+json"))) throw new Error("Invalid metadata response");
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 65_536) throw new Error("Metadata too large");
    const document: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const parsed = metadataSchema.safeParse(document);
    if (!parsed.success || typeof document !== "object" || !document || !("client_id" in document) ||
        document.client_id !== clientId || !parsed.data.client_name) throw new Error("Invalid client metadata");
    const methods = parsed.data.token_endpoint_auth_methods_supported ?? [parsed.data.token_endpoint_auth_method ?? "none"];
    if (!methods.includes("none")) throw new Error("This client does not support public PKCE authentication");
    if (parsed.data.grant_types && !parsed.data.grant_types.includes("authorization_code")) throw new Error("Unsupported grants");
    const cache = response.headers.get("cache-control") ?? "";
    const maxAge = /\bmax-age=(\d+)/i.exec(cache)?.[1];
    const seconds = /\bno-(store|cache)\b/i.test(cache) ? 0 : Math.min(Number(maxAge ?? 3600), 86400);
    const data = {
      name: parsed.data.client_name, redirectUris: parsed.data.redirect_uris,
      grantTypes: parsed.data.grant_types ?? ["authorization_code", "refresh_token"],
      metadataExpiresAt: new Date(Date.now() + seconds * 1000),
    };
    const [row] = await unsafeDb.insert(oauthClients).values({ id: newId(), clientId, ...data })
      .onConflictDoUpdate({ target: oauthClients.clientId, set: data }).returning();
    return row;
  } catch {
    throw new OAuthProblem("invalid_client", "The client metadata could not be fetched or validated.");
  } finally {
    if (timer) clearTimeout(timer);
    abort.abort();
  }
}
