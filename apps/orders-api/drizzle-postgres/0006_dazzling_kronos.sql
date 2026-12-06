CREATE TABLE "service_availability" (
	"service_type" "service_type" PRIMARY KEY NOT NULL,
	"in_stock" boolean DEFAULT true NOT NULL,
	"note" varchar(120),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" bigint
);
--> statement-breakpoint
ALTER TABLE "service_availability" ADD CONSTRAINT "service_availability_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;