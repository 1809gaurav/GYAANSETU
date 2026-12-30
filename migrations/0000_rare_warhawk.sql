CREATE TABLE "answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"question_id" varchar(64) NOT NULL,
	"selected_option_index" integer,
	"is_correct" boolean DEFAULT false NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "answers_user_attempt_question_unique" UNIQUE("user_id","attempt_id","question_id"),
	CONSTRAINT "answers_selected_option_index_check" CHECK ("answers"."selected_option_index" IS NULL OR ("answers"."selected_option_index" >= 0 AND "answers"."selected_option_index" < 4))
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"subject_id" varchar(64) NOT NULL,
	"topic" varchar(120) NOT NULL,
	"question" text NOT NULL,
	"options" text[] NOT NULL,
	"answer_index" integer NOT NULL,
	"explanation" text NOT NULL,
	"source" varchar(100),
	"reviewed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "questions_options_count_check" CHECK (cardinality("questions"."options") = 4),
	CONSTRAINT "questions_answer_index_check" CHECK ("questions"."answer_index" >= 0 AND "questions"."answer_index" < cardinality("questions"."options"))
);
--> statement-breakpoint
CREATE TABLE "quiz_attempts" (
	"id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"category" varchar(32) NOT NULL,
	"question_count" integer NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"wrong_count" integer DEFAULT 0 NOT NULL,
	"skipped_count" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quiz_attempts_user_id_pk" PRIMARY KEY("user_id","id"),
	CONSTRAINT "quiz_attempts_category_check" CHECK ("quiz_attempts"."category" IN ('quant', 'reasoning', 'english', 'general-awareness', 'mix')),
	CONSTRAINT "quiz_attempts_counts_check" CHECK ("quiz_attempts"."question_count" >= 0 AND "quiz_attempts"."correct_count" >= 0 AND "quiz_attempts"."wrong_count" >= 0 AND "quiz_attempts"."skipped_count" >= 0 AND "quiz_attempts"."correct_count" + "quiz_attempts"."wrong_count" + "quiz_attempts"."skipped_count" = "quiz_attempts"."question_count")
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"family_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"replaced_by_token_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "refresh_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"language" varchar(16) DEFAULT 'english' NOT NULL,
	"voice_enabled" boolean DEFAULT true NOT NULL,
	"high_contrast_mode" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "settings_language_check" CHECK ("settings"."language" IN ('english', 'hindi'))
);
--> statement-breakpoint
CREATE TABLE "study_activity" (
	"user_id" uuid NOT NULL,
	"activity_date" date NOT NULL,
	"milliseconds" bigint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_activity_user_date_pk" PRIMARY KEY("user_id","activity_date"),
	CONSTRAINT "study_activity_milliseconds_check" CHECK ("study_activity"."milliseconds" >= 0)
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" varchar(64) PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(254) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"device_progress_imported_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_normalized_check" CHECK ("users"."email" = lower(btrim("users"."email")))
);
--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_attempt_owner_fk" FOREIGN KEY ("user_id","attempt_id") REFERENCES "public"."quiz_attempts"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_replaced_by_token_id_refresh_tokens_id_fk" FOREIGN KEY ("replaced_by_token_id") REFERENCES "public"."refresh_tokens"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_activity" ADD CONSTRAINT "study_activity_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "answers_user_id_idx" ON "answers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "questions_subject_topic_idx" ON "questions" USING btree ("subject_id","topic");--> statement-breakpoint
CREATE INDEX "quiz_attempts_user_completed_at_idx" ON "quiz_attempts" USING btree ("user_id","completed_at");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_expires_idx" ON "refresh_tokens" USING btree ("user_id","expires_at");--> statement-breakpoint
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "study_activity_date_idx" ON "study_activity" USING btree ("activity_date");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_unique" ON "users" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");