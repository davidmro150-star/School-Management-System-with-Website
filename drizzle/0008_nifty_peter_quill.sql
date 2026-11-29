CREATE TABLE "class_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"start_time" varchar(10) NOT NULL,
	"end_time" varchar(10) NOT NULL,
	"period_type" varchar(20) DEFAULT 'class' NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_routine_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_section_id" uuid NOT NULL,
	"period_id" uuid NOT NULL,
	"teacher_subject_assignment_id" uuid NOT NULL,
	"day_of_week" varchar(20) NOT NULL,
	"academic_year" varchar(20) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "class_routine_entries" ADD CONSTRAINT "class_routine_entries_class_section_id_class_sections_id_fk" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_routine_entries" ADD CONSTRAINT "class_routine_entries_period_id_class_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."class_periods"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_routine_entries" ADD CONSTRAINT "class_routine_entries_teacher_subject_assignment_id_teacher_subject_assignments_id_fk" FOREIGN KEY ("teacher_subject_assignment_id") REFERENCES "public"."teacher_subject_assignments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "class_periods_order_idx" ON "class_periods" USING btree ("sort_order");--> statement-breakpoint
CREATE INDEX "class_periods_active_idx" ON "class_periods" USING btree ("is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "class_routine_section_day_period_unique" ON "class_routine_entries" USING btree ("class_section_id","day_of_week","period_id","academic_year");--> statement-breakpoint
CREATE INDEX "class_routine_section_idx" ON "class_routine_entries" USING btree ("class_section_id");--> statement-breakpoint
CREATE INDEX "class_routine_assignment_idx" ON "class_routine_entries" USING btree ("teacher_subject_assignment_id");--> statement-breakpoint
CREATE INDEX "class_routine_day_idx" ON "class_routine_entries" USING btree ("day_of_week");--> statement-breakpoint
CREATE INDEX "class_routine_year_idx" ON "class_routine_entries" USING btree ("academic_year");