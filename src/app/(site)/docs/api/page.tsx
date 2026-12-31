import { CopyBlock } from "@/components/app/copy";
import { TextLink } from "@/components/text-link";
import { docMetadata } from "@/lib/docs";
import { APP_URL, GITHUB_URL } from "@/lib/site";
import { DocArticle } from "../_components/doc-article";

export const metadata = docMetadata("api");

const doc = (file: string) => `${GITHUB_URL}/blob/development/docs/${file}`;

export default function ApiDocsPage() {
  const app = APP_URL.replace(/\/+$/, "");

  return (
    <DocArticle slug="api">
      <p>
        Everything you can do in the app can also be done by code or by an AI agent. This
        page says where each surface is documented. The developer references live in the
        open-source repository on GitHub, next to the code they describe.
      </p>

      <h2>REST API</h2>
      <p>
        <code>{`${app}/api/v1`}</code> lists and reads endpoints, publishes form schemas,
        reads, filters and exports submissions, and reads destinations and their
        deliveries. It is meant for servers, not browsers, and is described by an OpenAPI
        3.1 file you can load into most API tools:
      </p>
      <CopyBlock label="OpenAPI document" code={`${app}/api/v1/openapi.json`} />
      <ul>
        <li>
          <TextLink href={doc("33-agent-api.md")} external>
            REST API, MCP tools and CLI reference
          </TextLink>
        </li>
        <li>
          <TextLink href={doc("26-api.md")} external>
            The submission endpoint and the outcome API
          </TextLink>
          , including how to post a lead’s outcome (won, lost or disqualified) back from
          your CRM.
        </li>
        <li>
          <TextLink href={doc("28-destinations.md")} external>
            Destinations and the webhook contract
          </TextLink>
        </li>
      </ul>

      <h2>API keys</h2>
      <p>
        Every surface uses the same workspace key, sent as{" "}
        <code>Authorization: Bearer &lt;key&gt;</code>. Run{" "}
        <code>npx endpointforms login</code> to get one by email, or create one through
        the MCP server. Keys made under <strong>Settings → Outcome API keys</strong> can
        only post outcomes; they cannot read submissions.
      </p>

      <h2>MCP server for AI agents</h2>
      <p>
        An agent such as Claude or ChatGPT can sign up, create endpoints, get the install
        snippet and read submissions through the account MCP server at{" "}
        <code>{`${app}/api/mcp`}</code>. Each endpoint with a published form also has its
        own MCP server, so an agent can fill in the form as a tool; those submissions are
        stamped Agent.
      </p>
      <ul>
        <li>
          <TextLink href={doc("32-agent-onboarding.md")} external>
            Agent onboarding
          </TextLink>
        </li>
        <li>
          <TextLink href={doc("25-manifest-spec.md")} external>
            The per-form MCP server (Manifest)
          </TextLink>
        </li>
      </ul>

      <h2>Command-line tool</h2>
      <CopyBlock
        label="CLI"
        code={[
          "npx endpointforms login",
          "npx endpointforms endpoints ls",
          "npx endpointforms submissions export --format csv --output leads.csv",
        ].join("\n")}
      />
      <p>
        Needs Node 20 or later. Every command takes <code>--json</code>. Full usage is in
        the{" "}
        <TextLink href={`${GITHUB_URL}/blob/development/packages/cli/README.md`} external>
          CLI README
        </TextLink>
        .
      </p>

      <h2>Self-hosting</h2>
      <p>
        Endpoint Forms is open source under the AGPL. The{" "}
        <TextLink href={doc("24-self-hosting.md")} external>
          self-hosting guide
        </TextLink>{" "}
        covers running your own copy, and the code is on{" "}
        <TextLink href={GITHUB_URL} external>
          GitHub
        </TextLink>
        .
      </p>
    </DocArticle>
  );
}
