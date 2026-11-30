ALTER TABLE "student_enrollments" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD COLUMN "archived_by_user_id" varchar(255);--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD COLUMN "archive_reason" varchar(500);