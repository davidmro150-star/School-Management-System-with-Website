
import {
  and,
  desc,
  eq,
  isNull,
} from "drizzle-orm";

import { db } from "@/db";
import {
  teacherAssignments,
  teacherProfiles,
  classSections,
  schoolClasses,
} from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

const MANAGER_ROLES = ["superAdmin", "principal"];

function errorResponse(message, status = 400) {
  return Response.json(
    { success: false, message },
    { status }
  );
}

// GET: List assignments.
// Super Admin and Principal can see all assignments.
// Teachers can only see their own assignments.
export async function GET(request) {
  const permission = await requirePermission(
    request,
    "academics",
    "read"
  );

  if (!permission.authorized) {
    return permission.response;
  }

  const currentUser = permission.user;
  const role = currentUser.role;

  if (!MANAGER_ROLES.includes(role) && role !== "teacher") {
    return errorResponse("You do not have permission to view teacher assignments.", 403);
  }

  const { searchParams } = new URL(request.url);

  const academicYear = searchParams.get("academicYear");
  const requestedTeacherId = searchParams.get("teacherUserId");
  const classSectionId = searchParams.get("classSectionId");
  const isActiveParam = searchParams.get("isActive");

  const conditions = [
    isNull(teacherProfiles.deletedAt),
    isNull(authUser.deletedAt),
    eq(authUser.role, "teacher"),
  ];

  // Teachers can never override this filter.
  if (role === "teacher") {
    conditions.push(
      eq(teacherAssignments.teacherUserId, currentUser.id)
    );
  } else if (requestedTeacherId) {
    conditions.push(
      eq(teacherAssignments.teacherUserId, requestedTeacherId)
    );
  }

  if (academicYear) {
    conditions.push(
      eq(teacherAssignments.academicYear, academicYear)
    );
  }

  if (classSectionId) {
    conditions.push(
      eq(teacherAssignments.classSectionId, classSectionId)
    );
  }

  if (isActiveParam === "true") {
    conditions.push(eq(teacherAssignments.isActive, true));
  } else if (isActiveParam === "false") {
    conditions.push(eq(teacherAssignments.isActive, false));
  }

  try {
    const assignments = await db
      .select({
        id: teacherAssignments.id,
        teacherUserId: teacherAssignments.teacherUserId,
        teacherName: authUser.name,
        teacherEmail: authUser.email,
        employeeId: teacherProfiles.employeeId,
        designation: teacherProfiles.designation,
        classSectionId: classSections.id,
        sectionName: classSections.name,
        classId: schoolClasses.id,
        className: schoolClasses.name,
        academicYear: teacherAssignments.academicYear,
        isActive: teacherAssignments.isActive,
        assignedAt: teacherAssignments.assignedAt,
        createdAt: teacherAssignments.createdAt,
        updatedAt: teacherAssignments.updatedAt,
      })
      .from(teacherAssignments)
      .innerJoin(
        teacherProfiles,
        eq(teacherAssignments.teacherUserId, teacherProfiles.userId)
      )
      .innerJoin(
        authUser,
        eq(teacherAssignments.teacherUserId, authUser.id)
      )
      .innerJoin(
        classSections,
        eq(teacherAssignments.classSectionId, classSections.id)
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(and(...conditions))
      .orderBy(desc(teacherAssignments.assignedAt));

    return Response.json({
      success: true,
      data: assignments,
      total: assignments.length,
    });
  } catch (error) {
    console.error("GET teacher assignments error:", error);

    return errorResponse(
      "Failed to load teacher assignments.",
      500
    );
  }
}

// POST: Create or reactivate a teacher assignment.
export async function POST(request) {
  const permission = await requirePermission(
    request,
    "academics",
    "manage"
  );

  if (!permission.authorized) {
    return permission.response;
  }

  try {
    const body = await request.json();

    const teacherUserId = String(body.teacherUserId || "").trim();
    const classSectionId = String(body.classSectionId || "").trim();
    const academicYear = String(body.academicYear || "").trim();

    if (!teacherUserId || !classSectionId || !academicYear) {
      return errorResponse(
        "Teacher, class section, and academic year are required."
      );
    }

    if (academicYear.length > 20) {
      return errorResponse("Academic year cannot exceed 20 characters.");
    }

    const [teacher] = await db
      .select({
        userId: teacherProfiles.userId,
        employmentStatus: teacherProfiles.employmentStatus,
        deletedAt: teacherProfiles.deletedAt,
        role: authUser.role,
        userDeletedAt: authUser.deletedAt,
      })
      .from(teacherProfiles)
      .innerJoin(
        authUser,
        eq(teacherProfiles.userId, authUser.id)
      )
      .where(
        and(
          eq(teacherProfiles.userId, teacherUserId),
          isNull(teacherProfiles.deletedAt),
          isNull(authUser.deletedAt)
        )
      )
      .limit(1);

    if (!teacher || teacher.role !== "teacher") {
      return errorResponse("Teacher account was not found.", 404);
    }

    if (teacher.employmentStatus !== "active") {
      return errorResponse(
        "Only active teachers can receive new class assignments."
      );
    }

    const [section] = await db
      .select({
        id: classSections.id,
        isActive: classSections.isActive,
        classIsActive: schoolClasses.isActive,
      })
      .from(classSections)
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(eq(classSections.id, classSectionId))
      .limit(1);

    if (!section) {
      return errorResponse("Class section was not found.", 404);
    }

    if (!section.isActive || !section.classIsActive) {
      return errorResponse(
        "This class or section is inactive and cannot be assigned."
      );
    }

    const [existingAssignment] = await db
      .select()
      .from(teacherAssignments)
      .where(
        and(
          eq(teacherAssignments.teacherUserId, teacherUserId),
          eq(teacherAssignments.classSectionId, classSectionId),
          eq(teacherAssignments.academicYear, academicYear)
        )
      )
      .limit(1);

    if (existingAssignment?.isActive) {
      return errorResponse(
        "This teacher is already assigned to this section for the selected academic year.",
        409
      );
    }

    if (existingAssignment) {
      const [updatedAssignment] = await db
        .update(teacherAssignments)
        .set({
          isActive: true,
          assignedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(teacherAssignments.id, existingAssignment.id))
        .returning();

      return Response.json({
        success: true,
        message: "Teacher assignment reactivated successfully.",
        data: updatedAssignment,
      });
    }

    const [newAssignment] = await db
      .insert(teacherAssignments)
      .values({
        teacherUserId,
        classSectionId,
        academicYear,
        isActive: true,
      })
      .returning();

    return Response.json(
      {
        success: true,
        message: "Teacher assigned to class successfully.",
        data: newAssignment,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === "23505" || error?.cause?.code === "23505") {
      return errorResponse(
        "This teacher assignment already exists.",
        409
      );
    }

    console.error("POST teacher assignment error:", error);

    return errorResponse(
      "Failed to create teacher assignment.",
      500
    );
  }
}

// PATCH: Activate or deactivate an existing assignment.
export async function PATCH(request) {
  const permission = await requirePermission(
    request,
    "academics",
    "manage"
  );

  if (!permission.authorized) {
    return permission.response;
  }

  try {
    const body = await request.json();

    const assignmentId = String(body.assignmentId || "").trim();

    if (!assignmentId || typeof body.isActive !== "boolean") {
      return errorResponse(
        "Assignment ID and a valid active status are required."
      );
    }

    const [existing] = await db
      .select({
        id: teacherAssignments.id,
      })
      .from(teacherAssignments)
      .where(eq(teacherAssignments.id, assignmentId))
      .limit(1);

    if (!existing) {
      return errorResponse("Teacher assignment was not found.", 404);
    }

    const [updated] = await db
      .update(teacherAssignments)
      .set({
        isActive: body.isActive,
        updatedAt: new Date(),
      })
      .where(eq(teacherAssignments.id, assignmentId))
      .returning();

    return Response.json({
      success: true,
      message: body.isActive
        ? "Teacher assignment activated successfully."
        : "Teacher assignment deactivated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error("PATCH teacher assignment error:", error);

    return errorResponse(
      "Failed to update teacher assignment.",
      500
    );
  }
}
