CREATE TYPE "public"."exam_marks_status" AS ENUM('draft', 'submitted', 'approved');--> statement-breakpoint
CREATE TYPE "public"."exam_result_status" AS ENUM('pass', 'fail', 'incomplete');--> statement-breakpoint
CREATE TYPE "public"."exam_schedule_status" AS ENUM('scheduled', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."examination_status" AS ENUM('draft', 'scheduled', 'ongoing', 'completed', 'published', 'archived');--> statement-breakpoint
CREATE TABLE "exam_class_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"examination_id" uuid NOT NULL,
	"class_section_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_grading_scales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"grade" varchar(10) NOT NULL,
	"minimum_percentage" numeric(5, 2) NOT NULL,
	"maximum_percentage" numeric(5, 2) NOT NULL,
	"grade_point" numeric(4, 2) NOT NULL,
	"remarks" varchar(100),
	"sort_order" integer DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_mark_components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_schedule_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"full_marks" integer NOT NULL,
	"pass_marks" integer NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_marks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_schedule_id" uuid NOT NULL,
	"student_enrollment_id" uuid NOT NULL,
	"component_marks" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"total_marks" integer,
	"status" "exam_marks_status" DEFAULT 'draft' NOT NULL,
	"remarks" text,
	"entered_by_user_id" varchar(255),
	"submitted_at" timestamp with time zone,
	"approved_by_user_id" varchar(255),
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_class_section_id" uuid NOT NULL,
	"student_enrollment_id" uuid NOT NULL,
	"obtained_marks" integer DEFAULT 0 NOT NULL,
	"total_marks" integer DEFAULT 0 NOT NULL,
	"percentage" numeric(5, 2) DEFAULT '0' NOT NULL,
	"grade" varchar(10),
	"grade_point" numeric(4, 2) DEFAULT '0' NOT NULL,
	"status" "exam_result_status" DEFAULT 'incomplete' NOT NULL,
	"subject_results" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"calculated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_class_section_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"teacher_subject_assignment_id" uuid,
	"exam_date" date NOT NULL,
	"start_time" varchar(10) NOT NULL,
	"end_time" varchar(10) NOT NULL,
	"status" "exam_schedule_status" DEFAULT 'scheduled' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(100) NOT NULL,
	"value" jsonb NOT NULL,
	"description" text,
	"updated_by_user_id" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exam_settings_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "examinations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(180) NOT NULL,
	"examination_type" varchar(80) NOT NULL,
	"academic_year" varchar(20) NOT NULL,
	"description" text,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" "examination_status" DEFAULT 'draft' NOT NULL,
	"passing_rule" varchar(30) DEFAULT 'overall' NOT NULL,
	"instructions" text,
	"created_by_user_id" varchar(255),
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "exam_class_sections" ADD CONSTRAINT "exam_class_sections_examination_id_examinations_id_fk" FOREIGN KEY ("examination_id") REFERENCES "public"."examinations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_class_sections" ADD CONSTRAINT "exam_class_sections_class_section_id_class_sections_id_fk" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_mark_components" ADD CONSTRAINT "exam_mark_components_exam_schedule_id_exam_schedules_id_fk" FOREIGN KEY ("exam_schedule_id") REFERENCES "public"."exam_schedules"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_exam_schedule_id_exam_schedules_id_fk" FOREIGN KEY ("exam_schedule_id") REFERENCES "public"."exam_schedules"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_student_enrollment_id_student_enrollments_id_fk" FOREIGN KEY ("student_enrollment_id") REFERENCES "public"."student_enrollments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_results" ADD CONSTRAINT "exam_results_exam_class_section_id_exam_class_sections_id_fk" FOREIGN KEY ("exam_class_section_id") REFERENCES "public"."exam_class_sections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_results" ADD CONSTRAINT "exam_results_student_enrollment_id_student_enrollments_id_fk" FOREIGN KEY ("student_enrollment_id") REFERENCES "public"."student_enrollments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_exam_class_section_id_exam_class_sections_id_fk" FOREIGN KEY ("exam_class_section_id") REFERENCES "public"."exam_class_sections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_teacher_subject_assignment_id_teacher_subject_assignments_id_fk" FOREIGN KEY ("teacher_subject_assignment_id") REFERENCES "public"."teacher_subject_assignments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exam_class_sections_exam_section_unique" ON "exam_class_sections" USING btree ("examination_id","class_section_id");--> statement-breakpoint
CREATE INDEX "exam_class_sections_examination_idx" ON "exam_class_sections" USING btree ("examination_id");--> statement-breakpoint
CREATE INDEX "exam_class_sections_section_idx" ON "exam_class_sections" USING btree ("class_section_id");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_grading_scales_grade_unique" ON "exam_grading_scales" USING btree ("grade");--> statement-breakpoint
CREATE INDEX "exam_grading_scales_order_idx" ON "exam_grading_scales" USING btree ("sort_order");--> statement-breakpoint
CREATE INDEX "exam_grading_scales_active_idx" ON "exam_grading_scales" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "exam_mark_components_schedule_idx" ON "exam_mark_components" USING btree ("exam_schedule_id");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_mark_components_schedule_name_unique" ON "exam_mark_components" USING btree ("exam_schedule_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_marks_schedule_student_unique" ON "exam_marks" USING btree ("exam_schedule_id","student_enrollment_id");--> statement-breakpoint
CREATE INDEX "exam_marks_schedule_idx" ON "exam_marks" USING btree ("exam_schedule_id");--> statement-breakpoint
CREATE INDEX "exam_marks_enrollment_idx" ON "exam_marks" USING btree ("student_enrollment_id");--> statement-breakpoint
CREATE INDEX "exam_marks_status_idx" ON "exam_marks" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_results_exam_student_unique" ON "exam_results" USING btree ("exam_class_section_id","student_enrollment_id");--> statement-breakpoint
CREATE INDEX "exam_results_exam_idx" ON "exam_results" USING btree ("exam_class_section_id");--> statement-breakpoint
CREATE INDEX "exam_results_enrollment_idx" ON "exam_results" USING btree ("student_enrollment_id");--> statement-breakpoint
CREATE INDEX "exam_results_status_idx" ON "exam_results" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_schedules_section_subject_unique" ON "exam_schedules" USING btree ("exam_class_section_id","subject_id");--> statement-breakpoint
CREATE INDEX "exam_schedules_section_idx" ON "exam_schedules" USING btree ("exam_class_section_id");--> statement-breakpoint
CREATE INDEX "exam_schedules_subject_idx" ON "exam_schedules" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "exam_schedules_date_idx" ON "exam_schedules" USING btree ("exam_date");--> statement-breakpoint
CREATE INDEX "exam_settings_key_idx" ON "exam_settings" USING btree ("key");--> statement-breakpoint
CREATE INDEX "examinations_name_year_idx" ON "examinations" USING btree ("name","academic_year");--> statement-breakpoint
CREATE INDEX "examinations_status_idx" ON "examinations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "examinations_year_idx" ON "examinations" USING btree ("academic_year");--> statement-breakpoint
CREATE INDEX "examinations_start_date_idx" ON "examinations" USING btree ("start_date");