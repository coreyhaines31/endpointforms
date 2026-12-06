# Endpoint Forms plugin — submission candidate

This package is not published. Its OAuth endpoint is implemented in #177, with production release and real Claude/ChatGPT testing pending. Do not upload or publish it until the release checks in [the connector guide](../../docs/34-chat-connector.md) pass.

It contains one remote OAuth MCP server and a skill for creating website forms. The server returns hosted links and embed snippets, scoped to one workspace the user owns. Lead reads need separate permission. Neither the package nor the connector supplies API keys.

For a submission ZIP, put `plugin.json`, `mcp.json`, `skills/` and `assets/` at the archive root. Keep credentials out. Set up required OAuth with CIMD or DCR in the platform's connection settings. Discovery supplies the endpoints and S256 PKCE support.

The [submission packet](../../docs/35-connector-listings.md) contains listing copy and review cases. Reviewer credentials, the real recording URL, domain verification and country availability must be completed in the publishing account. The schema-valid package does not itself establish directory approval.

Privacy: the server stores client metadata, the consent grant and hashed credentials. Tool calls can create or change forms; reading approved lead content shares it with the connected assistant provider. Users can disconnect in workspace settings. The service's policy is at https://endpointforms.com/privacy; read the release candidate's privacy changes before publishing.
