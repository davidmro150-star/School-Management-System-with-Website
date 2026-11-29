
import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db";
import {
  classPeriods,
  classRoutineEntries,
  classSections,
  schoolClasses,
  subjects,
  teacherProfiles,
  teacherSubjectAssignments,
} from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { requirePermission } from "@/lib/auth/require-permission";

const ALLOWED_DAYS = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
];

const hasManagementAccess = (role) =>
  ["superAdmin", "principal"].includes(role);

// GET: View class routine
export async function GET(request) {
  try {
    const auth = await requirePermission(request, "academics", "read");

    if (!auth.authorized) {
      return auth.response;
    }

    if (!hasManagementAccess(auth.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to view class routines.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);

    const classSectionId = searchParams.get("classSectionId");
    const academicYear = searchParams.get("academicYear");

    if (!classSectionId || !academicYear) {
      return Response.json(
        {
          success: false,
          message: "Please select a class section and academic year.",
        },
        { status: 400 }
      );
    }

    const entries = await db
      .select({
        id: classRoutineEntries.id,
        dayOfWeek: classRoutineEntries.dayOfWeek,
        academicYear: classRoutineEntries.academicYear,

        periodId: classPeriods.id,
        periodName: classPeriods.name,
        startTime: classPeriods.startTime,
        endTime: classPeriods.endTime,
        periodType: classPeriods.periodType,
        sortOrder: classPeriods.sortOrder,

        assignmentId: teacherSubjectAssignments.id,
        teacherUserId: teacherSubjectAssignments.teacherUserId,
        teacherName: authUser.name,
        employeeId: teacherProfiles.employeeId,

        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectCode: subjects.code,

        classSectionId: classSections.id,
        sectionName: classSections.name,
        className: schoolClasses.name,
      })
      .from(classRoutineEntries)
      .innerJoin(
        classPeriods,
        eq(classRoutineEntries.periodId, classPeriods.id)
      )
      .innerJoin(
        teacherSubjectAssignments,
        eq(
          classRoutineEntries.teacherSubjectAssignmentId,
          teacherSubjectAssignments.id
        )
      )
      .innerJoin(
        teacherProfiles,
        eq(
          teacherSubjectAssignments.teacherUserId,
          teacherProfiles.userId
        )
      )
      .innerJoin(
        authUser,
        eq(teacherProfiles.userId, authUser.id)
      )
      .innerJoin(
        subjects,
        eq(teacherSubjectAssignments.subjectId, subjects.id)
      )
      .innerJoin(
        classSections,
        eq(classRoutineEntries.classSectionId, classSections.id)
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          eq(classRoutineEntries.classSectionId, classSectionId),
          eq(classRoutineEntries.academicYear, academicYear)
        )
      )
      .orderBy(
        asc(classPeriods.sortOrder),
        asc(classRoutineEntries.dayOfWeek)
      );

    return Response.json({
      success: true,
      data: entries,
    });
  } catch (error) {
    console.error("Get class routine error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to load class routine.",
      },
      { status: 500 }
    );
  }
}

// POST: Add a class routine entry
export async function POST(request) {
  try {
    const auth = await requirePermission(request, "academics", "manage");

    if (!auth.authorized) {
      return auth.response;
    }

    if (!hasManagementAccess(auth.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to manage class routines.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      classSectionId,
      periodId,
      teacherSubjectAssignmentId,
      dayOfWeek,
      academicYear,
    } = body;

    if (
      !classSectionId ||
      !periodId ||
      !teacherSubjectAssignmentId ||
      !dayOfWeek ||
      !academicYear
    ) {
      return Response.json(
        {
          success: false,
          message: "Please complete all required fields.",
        },
        { status: 400 }
      );
    }

    if (!ALLOWED_DAYS.includes(dayOfWeek)) {
      return Response.json(
        {
          success: false,
          message: "Please select a valid school day. Friday is a holiday.",
        },
        { status: 400 }
      );
    }

    if (
      typeof academicYear !== "string" ||
      academicYear.length > 20 ||
      !academicYear.trim()
    ) {
      return Response.json(
        {
          success: false,
          message: "Please enter a valid academic year.",
        },
        { status: 400 }
      );
    }

    // Check that the selected section is active.
    const [section] = await db
      .select({ id: classSections.id })
      .from(classSections)
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          eq(classSections.id, classSectionId),
          eq(classSections.isActive, true),
          eq(schoolClasses.isActive, true)
        )
      )
      .limit(1);

    if (!section) {
      return Response.json(
        {
          success: false,
          message: "Selected class section is unavailable.",
        },
        { status: 404 }
      );
    }

    // Break periods cannot be assigned a subject or teacher.
    const [period] = await db
      .select({
        id: classPeriods.id,
        periodType: classPeriods.periodType,
      })
      .from(classPeriods)
      .where(
        and(
          eq(classPeriods.id, periodId),
          eq(classPeriods.isActive, true)
        )
      )
      .limit(1);

    if (!period) {
      return Response.json(
        {
          success: false,
          message: "Selected period is unavailable.",
        },
        { status: 404 }
      );
    }

    if (period.periodType !== "class") {
      return Response.json(
        {
          success: false,
          message: "Break periods do not need a subject or teacher.",
        },
        { status: 400 }
      );
    }

    // Verify that the teacher-subject assignment belongs to this section and year.
    const [assignment] = await db
      .select({
        id: teacherSubjectAssignments.id,
      })
      .from(teacherSubjectAssignments)
      .innerJoin(
        teacherProfiles,
        eq(
          teacherSubjectAssignments.teacherUserId,
          teacherProfiles.userId
        )
      )
      .innerJoin(
        authUser,
        eq(teacherProfiles.userId, authUser.id)
      )
      .innerJoin(
        subjects,
        eq(teacherSubjectAssignments.subjectId, subjects.id)
      )
      .where(
        and(
          eq(teacherSubjectAssignments.id, teacherSubjectAssignmentId),
          eq(teacherSubjectAssignments.classSectionId, classSectionId),
          eq(teacherSubjectAssignments.academicYear, academicYear.trim()),
          eq(teacherSubjectAssignments.isActive, true),
          eq(teacherProfiles.employmentStatus, "active"),
          eq(subjects.isActive, true),
          eq(authUser.role, "teacher"),
          eq(authUser.banned, false)
        )
      )
      .limit(1);

    if (!assignment) {
      return Response.json(
        {
          success: false,
          message:
            "The selected teacher and subject assignment is not active for this class and academic year.",
        },
        { status: 400 }
      );
    }

    const [existingEntry] = await db
      .select({ id: classRoutineEntries.id })
      .from(classRoutineEntries)
      .where(
        and(
          eq(classRoutineEntries.classSectionId, classSectionId),
          eq(classRoutineEntries.periodId, periodId),
          eq(classRoutineEntries.dayOfWeek, dayOfWeek),
          eq(classRoutineEntries.academicYear, academicYear.trim())
        )
      )
      .limit(1);

    if (existingEntry) {
      return Response.json(
        {
          success: false,
          message: "This period already has a routine entry for that day.",
        },
        { status: 409 }
      );
    }

    const [newEntry] = await db
      .insert(classRoutineEntries)
      .values({
        classSectionId,
        periodId,
        teacherSubjectAssignmentId,
        dayOfWeek,
        academicYear: academicYear.trim(),
      })
      .returning();

    return Response.json(
      {
        success: true,
        message: "Class routine entry added successfully.",
        data: newEntry,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create class routine error:", error);

    if (error.code === "23505") {
      return Response.json(
        {
          success: false,
          message: "This period already has a routine entry for that day.",
        },
        { status: 409 }
      );
    }

    return Response.json(
      {
        success: false,
        message: "Failed to add class routine entry.",
      },
      { status: 500 }
    );
  }
}
