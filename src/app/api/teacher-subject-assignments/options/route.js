import { and, asc, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import {
  teacherProfiles,
  teacherAssignments,
  subjects,
  classSections,
  schoolClasses,
} from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

export async function GET(request) {
  try {
    const auth = await requirePermission(
      request,
      "academics",
      "read"
    );

    if (!auth.authorized) {
      return auth.response;
    }

    // Only Super Admin and Principal can manage assignment options.
    if (!["superAdmin", "principal"].includes(auth.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to access these options.",
        },
        { status: 403 }
      );
    }

    // Active teachers with valid teacher accounts.
    const teachers = await db
      .select({
        userId: teacherProfiles.userId,
        employeeId: teacherProfiles.employeeId,
        name: authUser.name,
        email: authUser.email,
        phone: teacherProfiles.phone,
        designation: teacherProfiles.designation,
      })
      .from(teacherProfiles)
      .innerJoin(
        authUser,
        eq(teacherProfiles.userId, authUser.id)
      )
      .where(
        and(
          isNull(teacherProfiles.deletedAt),
          isNull(authUser.deletedAt),
          eq(teacherProfiles.employmentStatus, "active"),
          eq(authUser.role, "teacher"),
          eq(authUser.banned, false)
        )
      )
      .orderBy(asc(authUser.name));

    // Active subjects.
    const subjectOptions = await db
      .select({
        id: subjects.id,
        name: subjects.name,
        code: subjects.code,
        description: subjects.description,
      })
      .from(subjects)
      .where(eq(subjects.isActive, true))
      .orderBy(asc(subjects.name));

    // Active class sections belonging to active classes.
    const sections = await db
      .select({
        id: classSections.id,
        name: classSections.name,
        capacity: classSections.capacity,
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
      .orderBy(
        asc(schoolClasses.numericOrder),
        asc(classSections.name)
      );

    // Active teacher-to-class assignments.
    // Subject assignments can only be made for these combinations.
    const classAssignments = await db
      .select({
        id: teacherAssignments.id,
        teacherUserId: teacherAssignments.teacherUserId,
        classSectionId: teacherAssignments.classSectionId,
        academicYear: teacherAssignments.academicYear,
      })
      .from(teacherAssignments)
      .where(eq(teacherAssignments.isActive, true));

    return Response.json({
      success: true,
      data: {
        teachers,
        subjects: subjectOptions,
        sections,
        classAssignments,
      },
    });
  } catch (error) {
    console.error(
      "GET /api/teacher-subject-assignments/options error:",
      error
    );

    return Response.json(
      {
        success: false,
        message: "Failed to load teacher subject assignment options.",
      },
      { status: 500 }
    );
  }
}