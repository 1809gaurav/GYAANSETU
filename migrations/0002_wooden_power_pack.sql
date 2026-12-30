CREATE TABLE "gyansarthi_usage" (
	"user_id" uuid NOT NULL,
	"usage_date" date NOT NULL,
	"question_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gyansarthi_usage_user_date_pk" PRIMARY KEY("user_id","usage_date"),
	CONSTRAINT "gyansarthi_usage_question_count_check" CHECK ("gyansarthi_usage"."question_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "gyansarthi_usage" ADD CONSTRAINT "gyansarthi_usage_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;