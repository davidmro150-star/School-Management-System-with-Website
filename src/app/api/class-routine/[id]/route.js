
import { and, eq } from "drizzle-orm";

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

export async function PATCH(request, { params }) {
  try {
    const auth = await requirePermission(request, "academics", "manage");

    if (!auth.authorized) {
      return auth.response;
    }

    if (!hasManagementAccess(auth.user.role)) {
      return Response.json(
        { success: false, message: "You do not have permission." },
        { status: 403 }
      );
    }

    const { id } = await params;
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
        { success: false, message: "Please complete all required fields." },
        { status: 400 }
      );
    }

    if (
      !ALLOWED_DAYS.includes(dayOfWeek) ||
      typeof academicYear !== "string" ||
      !academicYear.trim() ||
      academicYear.length > 20
    ) {
      return Response.json(
        { success: false, message: "Please enter valid routine details." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select({ id: classRoutineEntries.id })
      .from(classRoutineEntries)
      .where(eq(classRoutineEntries.id, id))
      .limit(1);

    if (!existing) {
      return Response.json(
        { success: false, message: "Routine entry not found." },
        { status: 404 }
      );
    }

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
        { success: false, message: "Selected class section is unavailable." },
        { status: 404 }
      );
    }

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

    if (!period || period.periodType !== "class") {
      return Response.json(
        { success: false, message: "Please select an active class period." },
        { status: 400 }
      );
    }

    const [assignment] = await db
      .select({ id: teacherSubjectAssignments.id })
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
          message: "Selected teacher and subject assignment is not active for this class and academic year.",
        },
        { status: 400 }
      );
    }

    const [duplicate] = await db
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

    if (duplicate && duplicate.id !== id) {
      return Response.json(
        {
          success: false,
          message: "This period already has a routine entry for that day.",
        },
        { status: 409 }
      );
    }

    const [updated] = await db
      .update(classRoutineEntries)
      .set({
        classSectionId,
        periodId,
        teacherSubjectAssignmentId,
        dayOfWeek,
        academicYear: academicYear.trim(),
        updatedAt: new Date(),
      })
      .where(eq(classRoutineEntries.id, id))
      .returning();

    return Response.json({
      success: true,
      message: "Routine entry updated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("Update class routine error:", error);

    if (error.code === "23505") {
      return Response.json(
        { success: false, message: "This period already has a routine entry for that day." },
        { status: 409 }
      );
    }

    return Response.json(
      { success: false, message: "Failed to update routine entry." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requirePermission(request, "academics", "manage");

    if (!auth.authorized) {
      return auth.response;
    }

    if (!hasManagementAccess(auth.user.role)) {
      return Response.json(
        { success: false, message: "You do not have permission." },
        { status: 403 }
      );
    }

    const { id } = await params;

    const [existing] = await db
      .select({ id: classRoutineEntries.id })
      .from(classRoutineEntries)
      .where(eq(classRoutineEntries.id, id))
      .limit(1);

    if (!existing) {
      return Response.json(
        { success: false, message: "Routine entry not found." },
        { status: 404 }
      );
    }

    await db
      .delete(classRoutineEntries)
      .where(eq(classRoutineEntries.id, id));

    return Response.json({
      success: true,
      message: "Routine entry deleted successfully.",
    });
  } catch (error) {
    console.error("Delete class routine error:", error);

    return Response.json(
      { success: false, message: "Failed to delete routine entry." },
      { status: 500 }
    );
  }
}
