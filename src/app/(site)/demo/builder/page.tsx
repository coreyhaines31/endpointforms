import type { Metadata } from "next";

import { Container } from "@/components/container";
import { SchemaBuilder, type BuilderVersion } from "@/components/app/builder/builder";
import type { VersionSummary } from "@/components/app/builder/versions-panel";
import { DEMO_FORM, DEMO_PRIMARY_ENDPOINT, DEMO_SLUG } from "@/lib/demo/workspace";
import { pageTitle } from "@/lib/site";
import { RENDER_DOMAIN } from "@/lib/workspaces/slug";

const description =
  "Try the Endpoint Forms form builder with a sample demo-request form: fields, conditional logic, multi-step screens, theme and embed code, previewed live. Nothing is saved.";

export const metadata: Metadata = {
  title: pageTitle("Demo: the form builder"),
  description,
  alternates: { canonical: "/demo/builder" },
  openGraph: { title: "Endpoint Forms demo: the form builder", description, url: "/demo/builder" },
};

const DAY = 24 * 60 * 60 * 1000;

export default function DemoBuilderPage() {
  const now = new Date().getTime();
  const endpoint = DEMO_PRIMARY_ENDPOINT;
  const published: BuilderVersion = { id: "schema_v3", version: 3, mode: "warn", document: DEMO_FORM };

  const versions: VersionSummary[] = [
    { id: "schema_v3", version: 3, mode: "warn", source: "builder", createdAt: new Date(now - 12 * DAY).toISOString(), active: true, fieldCount: DEMO_FORM.fields.length },
    { id: "schema_v2", version: 2, mode: "warn", source: "builder", createdAt: new Date(now - 40 * DAY).toISOString(), active: false, fieldCount: 5 },
    { id: "schema_v1", version: 1, mode: "warn", source: "html_import", createdAt: new Date(now - 88 * DAY).toISOString(), active: false, fieldCount: 4 },
  ];

  return (
    <Container className="max-w-[76rem] pt-10">
      <p className="font-mono text-label uppercase text-muted-foreground">
        Endpoints / {endpoint.name}
      </p>
      <h1 className="mt-4 text-h2">Form</h1>
      <p className="mt-3 max-w-[66ch] text-base text-muted-foreground">
        One definition, three surfaces: the form we host, the tool an agent calls, and what a
        raw POST is checked against. Edit anything here — the preview redraws as you type.
        In the demo, nothing you change is saved.
      </p>

      <div className="mt-6">
        <SchemaBuilder
          slug={DEMO_SLUG}
          publicId={endpoint.publicId}
          endpointName={endpoint.name}
          archived={false}
          submissionCount={endpoint.submissionCount}
          published={published}
          draft={null}
          versions={versions}
          // The demo workspace is sample data: no form is published at its
          // address, so there is no live form to link to.
          formUrl={null}
          renderDomain={RENDER_DOMAIN}
          formAction="#"
          formRedirect="#"
        />
      </div>
    </Container>
  );
}
