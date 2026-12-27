CREATE TABLE "leave_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"group_id" text NOT NULL,
	"member_id" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "leave_requests_status_valid" CHECK ("leave_requests"."status" in ('pending', 'approved', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leave_requests_group" ON "leave_requests" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "leave_requests_member" ON "leave_requests" USING btree ("member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "leave_requests_pending_member" ON "leave_requests" USING btree ("member_id") WHERE "leave_requests"."status" = 'pending';
-- Lock the new table from the public Supabase API, like every other table.
ALTER TABLE "leave_requests" ENABLE ROW LEVEL SECURITY;
