
import { and, asc, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import {
  classPeriods,
  classSections,
  schoolClasses,
  subjects,
  teacherProfiles,
  teacherSubjectAssignments,
} from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { requirePermission } from "@/lib/auth/require-permission";

export async function GET(request) {
  try {
    const auth = await requirePermission(request, "academics", "read");

    if (!auth.authorized) {
      return auth.response;
    }

    if (!["superAdmin", "principal"].includes(auth.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to view class routine options.",
        },
        { status: 403 }
      );
    }

    // Active class sections
    const sections = await db
      .select({
        id: classSections.id,
        name: classSections.name,
        classId: schoolClasses.id,
        className: schoolClasses.name,
        numericOrder: schoolClasses.numericOrder,
      })
      .from(classSections)
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          eq(classSections.isActive, true),
          eq(schoolClasses.isActive, true)
        )
      )
      .orderBy(asc(schoolClasses.numericOrder), asc(classSections.name));

    // Active periods and breaks
    const periods = await db
      .select({
        id: classPeriods.id,
        name: classPeriods.name,
        startTime: classPeriods.startTime,
        endTime: classPeriods.endTime,
        periodType: classPeriods.periodType,
        sortOrder: classPeriods.sortOrder,
      })
      .from(classPeriods)
      .where(eq(classPeriods.isActive, true))
      .orderBy(asc(classPeriods.sortOrder));

    // Active teacher-subject assignments
    const assignments = await db
      .select({
        id: teacherSubjectAssignments.id,
        teacherUserId: teacherSubjectAssignments.teacherUserId,
        teacherName: authUser.name,
        employeeId: teacherProfiles.employeeId,
        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        classSectionId: classSections.id,
        sectionName: classSections.name,
        className: schoolClasses.name,
        academicYear: teacherSubjectAssignments.academicYear,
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
      .innerJoin(
        classSections,
        eq(
          teacherSubjectAssignments.classSectionId,
          classSections.id
        )
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          eq(teacherSubjectAssignments.isActive, true),
          eq(teacherProfiles.employmentStatus, "active"),
          isNull(teacherProfiles.deletedAt),
          isNull(authUser.deletedAt),
          eq(subjects.isActive, true),
          eq(classSections.isActive, true),
          eq(schoolClasses.isActive, true)
        )
      )
      .orderBy(
        asc(schoolClasses.numericOrder),
        asc(classSections.name),
        asc(subjects.name),
        asc(authUser.name)
      );

    return Response.json({
      success: true,
      data: {
        sections,
        periods,
        assignments,
      },
    });
  } catch (error) {
    console.error("Class routine options error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to load class routine options.",
      },
      { status: 500 }
    );
  }
}
