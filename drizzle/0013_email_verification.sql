CREATE TABLE "endpoint_email_policies" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"endpoint_id" uuid NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"field_key" text DEFAULT 'email' NOT NULL,
	"block_invalid" boolean DEFAULT false NOT NULL,
	"encrypted_api_key" text,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "email_verification" jsonb;--> statement-breakpoint
ALTER TABLE "endpoint_email_policies" ADD CONSTRAINT "endpoint_email_policies_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "endpoint_email_policies" ADD CONSTRAINT "endpoint_email_policies_endpoint_fk" FOREIGN KEY ("workspace_id","endpoint_id") REFERENCES "public"."endpoints"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "endpoint_email_policies_endpoint_key" ON "endpoint_email_policies" USING btree ("endpoint_id");--> statement-breakpoint
CREATE INDEX "endpoint_email_policies_workspace_idx" ON "endpoint_email_policies" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "submissions_email_verification_pending_idx" ON "submissions" USING btree ("endpoint_id","created_at") WHERE "submissions"."email_verification"->>'dispatched' = 'false';
--> statement-breakpoint
ALTER TABLE "endpoint_email_policies" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "endpoint_email_policies" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "endpoint_email_policies_workspace_isolation" ON "endpoint_email_policies"
  USING (app_current_workspace_id() IS NULL OR "workspace_id" = app_current_workspace_id())
  WITH CHECK (app_current_workspace_id() IS NULL OR "workspace_id" = app_current_workspace_id());
