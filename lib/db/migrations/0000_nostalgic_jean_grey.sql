CREATE TABLE "answers" (
	"date" text NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	"at" bigint NOT NULL,
	CONSTRAINT "answers_date_author_pk" PRIMARY KEY("date","author")
);
--> statement-breakpoint
CREATE TABLE "capsules" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"authors" jsonb NOT NULL,
	"contributions" jsonb NOT NULL,
	"unlock_at" bigint NOT NULL,
	"sealed_at" bigint,
	"opened_at" bigint,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "checkins" (
	"date" text NOT NULL,
	"author" text NOT NULL,
	"at" bigint NOT NULL,
	"spark_kind" text,
	"spark_body" text,
	CONSTRAINT "checkins_date_author_pk" PRIMARY KEY("date","author")
);
--> statement-breakpoint
CREATE TABLE "coupons" (
	"id" text PRIMARY KEY NOT NULL,
	"from_author" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"expires_on" text,
	"redeemed" boolean DEFAULT false NOT NULL,
	"redeemed_at" bigint,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "date_ideas" (
	"id" text PRIMARY KEY NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	"last_landed_at" bigint
);
--> statement-breakpoint
CREATE TABLE "journal" (
	"id" text PRIMARY KEY NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "memories" (
	"id" text PRIMARY KEY NOT NULL,
	"author" text NOT NULL,
	"title" text NOT NULL,
	"date" text NOT NULL,
	"caption" text NOT NULL,
	"photo_data_url" text,
	"created_at" bigint NOT NULL,
	"from_dream" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moods" (
	"date" text NOT NULL,
	"author" text NOT NULL,
	"mood_id" text NOT NULL,
	"at" bigint NOT NULL,
	CONSTRAINT "moods_date_author_pk" PRIMARY KEY("date","author")
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"id" text PRIMARY KEY NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	"kind" text NOT NULL,
	"created_at" bigint NOT NULL,
	"unseal_at" bigint
);
--> statement-breakpoint
CREATE TABLE "quiz_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"about" text NOT NULL,
	"taker" text NOT NULL,
	"items" jsonb NOT NULL,
	"score" integer NOT NULL,
	"taken_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quiz_questions" (
	"id" text PRIMARY KEY NOT NULL,
	"about" text NOT NULL,
	"prompt" text NOT NULL,
	"options" jsonb NOT NULL,
	"correct_index" integer NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reasons" (
	"id" text PRIMARY KEY NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scratches" (
	"id" text PRIMARY KEY NOT NULL,
	"taker" text NOT NULL,
	"body" text NOT NULL,
	"at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"author" text PRIMARY KEY NOT NULL,
	"ambient" boolean DEFAULT true NOT NULL,
	"chime" boolean DEFAULT false NOT NULL,
	"milestone_shown" integer DEFAULT 0 NOT NULL,
	"language" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "streak" (
	"id" text PRIMARY KEY NOT NULL,
	"last_active_date" text,
	"streak" integer DEFAULT 0 NOT NULL,
	"total_days" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_state" (
	"id" text PRIMARY KEY NOT NULL,
	"last_sync_date" text,
	"sync_streak" integer DEFAULT 0 NOT NULL,
	"total_syncs" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wishes" (
	"id" text PRIMARY KEY NOT NULL,
	"author" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"when_str" text,
	"note" text,
	"completed" boolean DEFAULT false NOT NULL,
	"completed_at" bigint,
	"created_at" bigint NOT NULL
);
