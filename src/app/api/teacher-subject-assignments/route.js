
import {
  and,
  desc,
  eq,
  isNull,
} from "drizzle-orm";

import { db } from "@/db";
import {
  teacherSubjectAssignments,
  teacherAssignments,
  teacherProfiles,
  subjects,
  classSections,
  schoolClasses,
} from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

function errorResponse(message, status = 400) {
  return Response.json(
    {
      success: false,
      message,
    },
    { status }
  );
}

// =====================================================
// GET: LIST TEACHER SUBJECT ASSIGNMENTS
// Super Admin / Principal: all assignments
// Teacher: own assignments only
// =====================================================

export async function GET(request) {
  try {
    const permission = await requirePermission(
      request,
      "academics",
      "read"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const currentUser = permission.user;

    if (
      !["superAdmin", "principal", "teacher"].includes(
        currentUser.role
      )
    ) {
      return errorResponse("Access denied.", 403);
    }

    const conditions = [];

    if (currentUser.role === "teacher") {
      conditions.push(
        eq(
          teacherSubjectAssignments.teacherUserId,
          currentUser.id
        )
      );
    }

    const assignments = await db
      .select({
        id: teacherSubjectAssignments.id,
        teacherUserId:
          teacherSubjectAssignments.teacherUserId,
        teacherName: authUser.name,
        employeeId: teacherProfiles.employeeId,
        phone: teacherProfiles.phone,

        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectCode: subjects.code,

        classSectionId: classSections.id,
        sectionName: classSections.name,
        className: schoolClasses.name,

        academicYear:
          teacherSubjectAssignments.academicYear,
        isActive: teacherSubjectAssignments.isActive,
        assignedAt: teacherSubjectAssignments.assignedAt,
        createdAt: teacherSubjectAssignments.createdAt,
        updatedAt: teacherSubjectAssignments.updatedAt,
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
        eq(
          teacherSubjectAssignments.subjectId,
          subjects.id
        )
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
        conditions.length > 0
          ? and(...conditions)
          : undefined
      )
      .orderBy(
        desc(teacherSubjectAssignments.createdAt)
      );

    return Response.json({
      success: true,
      data: assignments,
    });
  } catch (error) {
    console.error(
      "GET teacher subject assignments error:",
      error
    );

    return errorResponse(
      "Unable to load teacher subject assignments.",
      500
    );
  }
}

// =====================================================
// POST: CREATE OR REACTIVATE SUBJECT ASSIGNMENT
// Requires academics.manage
// =====================================================

export async function POST(request) {
  try {
    const permission = await requirePermission(
      request,
      "academics",
      "manage"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const body = await request.json();

    const teacherUserId =
      typeof body.teacherUserId === "string"
        ? body.teacherUserId.trim()
        : "";

    const subjectId =
      typeof body.subjectId === "string"
        ? body.subjectId.trim()
        : "";

    const classSectionId =
      typeof body.classSectionId === "string"
        ? body.classSectionId.trim()
        : "";

    const academicYear =
      typeof body.academicYear === "string"
        ? body.academicYear.trim()
        : "";

    if (
      !teacherUserId ||
      !subjectId ||
      !classSectionId ||
      !academicYear
    ) {
      return errorResponse(
        "Teacher, subject, class section, and academic year are required."
      );
    }

    if (academicYear.length > 20) {
      return errorResponse(
        "Academic year cannot exceed 20 characters."
      );
    }

    // -------------------------------------------------
    // 1. Verify active teacher profile and account
    // -------------------------------------------------

    const [teacher] = await db
      .select({
        userId: teacherProfiles.userId,
        employeeId: teacherProfiles.employeeId,
      })
      .from(teacherProfiles)
      .innerJoin(
        authUser,
        eq(teacherProfiles.userId, authUser.id)
      )
      .where(
        and(
          eq(teacherProfiles.userId, teacherUserId),
          eq(teacherProfiles.employmentStatus, "active"),
          eq(authUser.role, "teacher"),
          isNull(teacherProfiles.deletedAt),
          isNull(authUser.deletedAt)
        )
      )
      .limit(1);

    if (!teacher) {
      return errorResponse(
        "The selected teacher is unavailable or inactive.",
        404
      );
    }

    // -------------------------------------------------
    // 2. Verify active subject
    // -------------------------------------------------

    const [subject] = await db
      .select({
        id: subjects.id,
        name: subjects.name,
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
      return errorResponse(
        "The selected subject is unavailable or inactive.",
        404
      );
    }

    // -------------------------------------------------
    // 3. Verify active class section and class
    // -------------------------------------------------

    const [section] = await db
      .select({
        id: classSections.id,
        name: classSections.name,
        className: schoolClasses.name,
      })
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
      return errorResponse(
        "The selected class section is unavailable or inactive.",
        404
      );
    }

    // -------------------------------------------------
    // 4. Verify existing active class assignment
    // -------------------------------------------------

    const [classAssignment] = await db
      .select({
        id: teacherAssignments.id,
      })
      .from(teacherAssignments)
      .where(
        and(
          eq(
            teacherAssignments.teacherUserId,
            teacherUserId
          ),
          eq(
            teacherAssignments.classSectionId,
            classSectionId
          ),
          eq(
            teacherAssignments.academicYear,
            academicYear
          ),
          eq(teacherAssignments.isActive, true)
        )
      )
      .limit(1);

    if (!classAssignment) {
      return errorResponse(
        "This teacher must have an active class assignment for the selected class section and academic year before receiving a subject assignment."
      );
    }

    // -------------------------------------------------
    // 5. Check for an existing assignment
    // -------------------------------------------------

    const [existing] = await db
      .select({
        id: teacherSubjectAssignments.id,
        isActive: teacherSubjectAssignments.isActive,
      })
      .from(teacherSubjectAssignments)
      .where(
        and(
          eq(
            teacherSubjectAssignments.teacherUserId,
            teacherUserId
          ),
          eq(
            teacherSubjectAssignments.subjectId,
            subjectId
          ),
          eq(
            teacherSubjectAssignments.classSectionId,
            classSectionId
          ),
          eq(
            teacherSubjectAssignments.academicYear,
            academicYear
          )
        )
      )
      .limit(1);

    if (existing?.isActive) {
      return errorResponse(
        "This teacher is already assigned to this subject, class section, and academic year.",
        409
      );
    }

    // -------------------------------------------------
    // 6. Reactivate an existing inactive assignment
    // -------------------------------------------------

    if (existing) {
      const [updated] = await db
        .update(teacherSubjectAssignments)
        .set({
          isActive: true,
          updatedAt: new Date(),
        })
        .where(
          eq(
            teacherSubjectAssignments.id,
            existing.id
          )
        )
        .returning();

      return Response.json(
        {
          success: true,
          message: "Subject assignment reactivated successfully.",
          data: updated,
        },
        { status: 200 }
      );
    }

    // -------------------------------------------------
    // 7. Create new subject assignment
    // -------------------------------------------------

    const [assignment] = await db
      .insert(teacherSubjectAssignments)
      .values({
        teacherUserId,
        subjectId,
        classSectionId,
        academicYear,
        isActive: true,
      })
      .returning();

    return Response.json(
      {
        success: true,
        message: "Teacher subject assignment created successfully.",
        data: assignment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "POST teacher subject assignment error:",
      error
    );

    return errorResponse(
      "Unable to create teacher subject assignment.",
      500
    );
  }
}

// =====================================================
// PATCH: ACTIVATE / DEACTIVATE SUBJECT ASSIGNMENT
// Requires academics.manage
// =====================================================

export async function PATCH(request) {
  try {
    const permission = await requirePermission(
      request,
      "academics",
      "manage"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const body = await request.json();

    const assignmentId =
      typeof body.assignmentId === "string"
        ? body.assignmentId.trim()
        : "";

    const { isActive } = body;

    if (!assignmentId || typeof isActive !== "boolean") {
      return errorResponse(
        "A valid assignment ID and status are required."
      );
    }

    const [existing] = await db
      .select()
      .from(teacherSubjectAssignments)
      .where(
        eq(teacherSubjectAssignments.id, assignmentId)
      )
      .limit(1);

    if (!existing) {
      return errorResponse(
        "Subject assignment not found.",
        404
      );
    }

    // An assignment can only be activated if its
    // corresponding class assignment is still active.

    if (isActive) {
      const [classAssignment] = await db
        .select({
          id: teacherAssignments.id,
        })
        .from(teacherAssignments)
        .where(
          and(
            eq(
              teacherAssignments.teacherUserId,
              existing.teacherUserId
            ),
            eq(
              teacherAssignments.classSectionId,
              existing.classSectionId
            ),
            eq(
              teacherAssignments.academicYear,
              existing.academicYear
            ),
            eq(teacherAssignments.isActive, true)
          )
        )
        .limit(1);

      if (!classAssignment) {
        return errorResponse(
          "The teacher does not have an active class assignment for this academic year. Reactivate the class assignment first."
        );
      }
    }

    const [updated] = await db
      .update(teacherSubjectAssignments)
      .set({
        isActive,
        updatedAt: new Date(),
      })
      .where(
        eq(teacherSubjectAssignments.id, assignmentId)
      )
      .returning();

    return Response.json({
      success: true,
      message: isActive
        ? "Subject assignment activated successfully."
        : "Subject assignment deactivated successfully.",
      data: updated,
    });
  } catch (error) {
    console.error(
      "PATCH teacher subject assignment error:",
      error
    );

    return errorResponse(
      "Unable to update subject assignment.",
      500
    );
  }
}
