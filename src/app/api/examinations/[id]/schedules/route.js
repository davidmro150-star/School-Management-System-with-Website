
import {
  and,
  asc,
  eq,
  isNull,
  ne,
} from "drizzle-orm";

import { db } from "@/db";
import {
  examinations,
  examClassSections,
  examSchedules,
  classSections,
  schoolClasses,
  subjects,
  teacherSubjectAssignments,
} from "@/db/schema";

import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

// =====================================================
// HELPERS
// =====================================================

function canManageExaminations(role) {
  return role === "superAdmin" || role === "principal";
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getExaminationId(params) {
  const { id } = await params;

  if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
    return null;
  }

  return id;
}

function isValidDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isValidTime(value) {
  if (typeof value !== "string") {
    return false;
  }

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    return false;
  }

  return true;
}

// =====================================================
// GET: FETCH EXAMINATION SCHEDULES
// =====================================================

export async function GET(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "examinations",
      "read"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    if (!canManageExaminations(permission.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to view examination schedules.",
        },
        { status: 403 }
      );
    }

    const examinationId = await getExaminationId(params);

    if (!examinationId) {
      return Response.json(
        {
          success: false,
          message: "Invalid examination ID.",
        },
        { status: 400 }
      );
    }

    const [exam] = await db
      .select()
      .from(examinations)
      .where(
        and(
          eq(examinations.id, examinationId),
          isNull(examinations.deletedAt)
        )
      )
      .limit(1);

    if (!exam) {
      return Response.json(
        {
          success: false,
          message: "Examination not found.",
        },
        { status: 404 }
      );
    }

    // Load examination sections.
    const sections = await db
      .select({
        examClassSectionId: examClassSections.id,
        classSectionId: classSections.id,
        className: schoolClasses.name,
        classNumericOrder: schoolClasses.numericOrder,
        sectionName: classSections.name,
      })
      .from(examClassSections)
      .innerJoin(
        classSections,
        eq(examClassSections.classSectionId, classSections.id)
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(eq(examClassSections.examinationId, examinationId))
      .orderBy(
        schoolClasses.numericOrder,
        classSections.name
      );

    // Load schedules with subject colors and section information.
    const schedules = await db
      .select({
        id: examSchedules.id,
        examClassSectionId: examSchedules.examClassSectionId,
        subjectId: examSchedules.subjectId,
        teacherSubjectAssignmentId:
          examSchedules.teacherSubjectAssignmentId,
        examDate: examSchedules.examDate,
        startTime: examSchedules.startTime,
        endTime: examSchedules.endTime,
        status: examSchedules.status,

        subjectName: subjects.name,
        subjectCode: subjects.code,
        subjectColor: subjects.color,

        classSectionId: classSections.id,
        className: schoolClasses.name,
        sectionName: classSections.name,

        teacherUserId: teacherSubjectAssignments.teacherUserId,
      })
      .from(examSchedules)
      .innerJoin(
        examClassSections,
        eq(
          examSchedules.examClassSectionId,
          examClassSections.id
        )
      )
      .innerJoin(
        subjects,
        eq(examSchedules.subjectId, subjects.id)
      )
      .innerJoin(
        classSections,
        eq(examClassSections.classSectionId, classSections.id)
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .leftJoin(
        teacherSubjectAssignments,
        eq(
          examSchedules.teacherSubjectAssignmentId,
          teacherSubjectAssignments.id
        )
      )
      .where(eq(examClassSections.examinationId, examinationId))
      .orderBy(
        asc(examSchedules.examDate),
        asc(examSchedules.startTime),
        asc(schoolClasses.numericOrder),
        asc(classSections.name)
      );

    // Load active subjects.
    const availableSubjects = await db
      .select({
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
        color: subjects.color,
      })
      .from(subjects)
      .where(eq(subjects.isActive, true))
      .orderBy(asc(subjects.name));

    // Load active teacher-subject assignments for this academic year.
    const teacherAssignments = await db
      .select({
        id: teacherSubjectAssignments.id,
        teacherUserId: teacherSubjectAssignments.teacherUserId,
        subjectId: teacherSubjectAssignments.subjectId,
        classSectionId: teacherSubjectAssignments.classSectionId,
        academicYear: teacherSubjectAssignments.academicYear,
      })
      .from(teacherSubjectAssignments)
      .where(
        and(
          eq(
            teacherSubjectAssignments.academicYear,
            exam.academicYear
          ),
          eq(teacherSubjectAssignments.isActive, true)
        )
      );

    return Response.json({
      success: true,
      data: {
        examination: {
          id: exam.id,
          name: exam.name,
          academicYear: exam.academicYear,
          startDate: exam.startDate,
          endDate: exam.endDate,
          status: exam.status,
        },
        sections,
        schedules,
        subjects: availableSubjects,
        teacherAssignments,
      },
    });
  } catch (error) {
    console.error("GET EXAMINATION SCHEDULES ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to load examination schedules.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// POST: CREATE EXAMINATION SCHEDULE
// =====================================================

export async function POST(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "examinations",
      "create"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    if (!canManageExaminations(permission.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to create examination schedules.",
        },
        { status: 403 }
      );
    }

    const examinationId = await getExaminationId(params);

    if (!examinationId) {
      return Response.json(
        {
          success: false,
          message: "Invalid examination ID.",
        },
        { status: 400 }
      );
    }

    const [exam] = await db
      .select()
      .from(examinations)
      .where(
        and(
          eq(examinations.id, examinationId),
          isNull(examinations.deletedAt)
        )
      )
      .limit(1);

    if (!exam) {
      return Response.json(
        {
          success: false,
          message: "Examination not found.",
        },
        { status: 404 }
      );
    }

    if (
      exam.status === "published" ||
      exam.status === "archived" ||
      exam.status === "completed"
    ) {
      return Response.json(
        {
          success: false,
          message: "Schedules cannot be added to this examination.",
        },
        { status: 409 }
      );
    }

    const body = await request.json();

    const examClassSectionId = body.examClassSectionId;
    const subjectId = body.subjectId;
    const teacherSubjectAssignmentId =
      body.teacherSubjectAssignmentId || null;
    const examDate = body.examDate;
    const startTime = body.startTime;
    const endTime = body.endTime;

    // Validate IDs.
    if (
      typeof examClassSectionId !== "string" ||
      !UUID_PATTERN.test(examClassSectionId) ||
      typeof subjectId !== "string" ||
      !UUID_PATTERN.test(subjectId)
    ) {
      return Response.json(
        {
          success: false,
          message: "Please select a valid class section and subject.",
        },
        { status: 400 }
      );
    }

    if (
      teacherSubjectAssignmentId !== null &&
      (
        typeof teacherSubjectAssignmentId !== "string" ||
        !UUID_PATTERN.test(teacherSubjectAssignmentId)
      )
    ) {
      return Response.json(
        {
          success: false,
          message: "Invalid teacher assignment.",
        },
        { status: 400 }
      );
    }

    // Validate date and time.
    if (!isValidDate(examDate)) {
      return Response.json(
        {
          success: false,
          message: "Please provide a valid examination date.",
        },
        { status: 400 }
      );
    }

    if (!isValidTime(startTime) || !isValidTime(endTime)) {
      return Response.json(
        {
          success: false,
          message: "Please provide valid start and end times.",
        },
        { status: 400 }
      );
    }

    if (endTime <= startTime) {
      return Response.json(
        {
          success: false,
          message: "End time must be later than start time.",
        },
        { status: 400 }
      );
    }

    if (
      examDate < exam.startDate ||
      examDate > exam.endDate
    ) {
      return Response.json(
        {
          success: false,
          message: "Schedule date must be within the examination date range.",
        },
        { status: 400 }
      );
    }

    // Confirm that this section belongs to this examination.
    const [examSection] = await db
      .select({
        id: examClassSections.id,
        classSectionId: examClassSections.classSectionId,
      })
      .from(examClassSections)
      .where(
        and(
          eq(examClassSections.id, examClassSectionId),
          eq(examClassSections.examinationId, examinationId)
        )
      )
      .limit(1);

    if (!examSection) {
      return Response.json(
        {
          success: false,
          message: "This class section is not included in the examination.",
        },
        { status: 400 }
      );
    }

    // Confirm that the subject exists and is active.
    const [subject] = await db
      .select({
        id: subjects.id,
      })
      .from(subjects)
      .where(
        and(
          eq(subjects.id, subjectId),
          eq(subjects.isActive, true)
        )
      )
      .limit(1);

    if (!subject) {
      return Response.json(
        {
          success: false,
          message: "Selected subject was not found or is inactive.",
        },
        { status: 400 }
      );
    }

    // Validate optional teacher assignment.
    if (teacherSubjectAssignmentId) {
      const [assignment] = await db
        .select({
          id: teacherSubjectAssignments.id,
        })
        .from(teacherSubjectAssignments)
        .where(
          and(
            eq(
              teacherSubjectAssignments.id,
              teacherSubjectAssignmentId
            ),
            eq(
              teacherSubjectAssignments.subjectId,
              subjectId
            ),
            eq(
              teacherSubjectAssignments.classSectionId,
              examSection.classSectionId
            ),
            eq(
              teacherSubjectAssignments.academicYear,
              exam.academicYear
            ),
            eq(teacherSubjectAssignments.isActive, true)
          )
        )
        .limit(1);

      if (!assignment) {
        return Response.json(
          {
            success: false,
            message: "The selected teacher assignment does not match this subject, section or academic year.",
          },
          { status: 400 }
        );
      }
    }

    // Check whether the subject is already scheduled for this section.
    const [existingSubjectSchedule] = await db
      .select({
        id: examSchedules.id,
      })
      .from(examSchedules)
      .where(
        and(
          eq(
            examSchedules.examClassSectionId,
            examClassSectionId
          ),
          eq(examSchedules.subjectId, subjectId)
        )
      )
      .limit(1);

    if (existingSubjectSchedule) {
      return Response.json(
        {
          success: false,
          message: "This subject is already scheduled for this class section.",
        },
        { status: 409 }
      );
    }

    // Check for overlapping examination times in the same section.
    const existingSchedules = await db
      .select({
        startTime: examSchedules.startTime,
        endTime: examSchedules.endTime,
      })
      .from(examSchedules)
      .where(
        and(
          eq(
            examSchedules.examClassSectionId,
            examClassSectionId
          ),
          eq(examSchedules.examDate, examDate),
          ne(examSchedules.status, "cancelled")
        )
      );

    const hasTimeConflict = existingSchedules.some((schedule) => {
      return (
        startTime < schedule.endTime &&
        endTime > schedule.startTime
      );
    });

    if (hasTimeConflict) {
      return Response.json(
        {
          success: false,
          message: "This time overlaps with another examination for the same class section.",
        },
        { status: 409 }
      );
    }

    // Save schedule.
    const [newSchedule] = await db
      .insert(examSchedules)
      .values({
        examClassSectionId,
        subjectId,
        teacherSubjectAssignmentId,
        examDate,
        startTime,
        endTime,
        status: "scheduled",
      })
      .returning();

    return Response.json(
      {
        success: true,
        message: "Examination schedule created successfully.",
        data: newSchedule,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE EXAMINATION SCHEDULE ERROR:", error);

    if (error?.code === "23505") {
      return Response.json(
        {
          success: false,
          message: "This subject is already scheduled for the selected class section.",
        },
        { status: 409 }
      );
    }

    return Response.json(
      {
        success: false,
        message: "Unable to create examination schedule.",
      },
      { status: 500 }
    );
  }
}
