import { handleAccountMcpRequest, type AccountMcpOptions } from "../account/mcp.ts";
import { connectorResource } from "./config.ts";
import { oauthChallenge, oauthError, oauthJson } from "./http.ts";
import { authenticateOAuthAccess } from "./model.ts";

export async function handleConnectorRequest(
  request: Request, options: Omit<AccountMcpOptions, "connector"> & { issuer?: string } = {},
): Promise<Response> {
  const { issuer, ...accountOptions } = options;
  const raw = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
  try {
    const caller = await authenticateOAuthAccess(raw, connectorResource(issuer));
    return handleAccountMcpRequest(request, { ...accountOptions,
      connector: { caller, challenge: (scope) => oauthChallenge(issuer, scope) },
    });
  } catch (error) {
    const result = oauthError(error);
    if (result.status === 401) {
      return oauthJson({ error: "invalid_token", error_description: "Connect your Endpoint Forms account to use this connector." }, 401,
        { "www-authenticate": oauthChallenge(issuer) });
    }
    return result;
  }
}
