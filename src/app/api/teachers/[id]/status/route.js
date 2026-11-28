
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { teacherProfiles } from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/auth/require-permission";

const ALLOWED_STATUSES = [
  "active",
  "inactive",
  "on_leave",
  "resigned",
  "terminated",
];

const BLOCKED_STATUSES = ["inactive", "resigned", "terminated"];

export async function PATCH(request, { params }) {
  try {
    // 1. Check permission
    const permission = await requirePermission(
      request,
      "staff",
      "update"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    // 2. Get teacher ID
    const { id } = await params;

    if (!id) {
      return Response.json(
        { success: false, message: "Teacher ID is required." },
        { status: 400 }
      );
    }

    // 3. Read request body
    const body = await request.json();
    const { status } = body;

    if (!ALLOWED_STATUSES.includes(status)) {
      return Response.json(
        {
          success: false,
          message: "Invalid employment status.",
          allowedStatuses: ALLOWED_STATUSES,
        },
        { status: 400 }
      );
    }

    // 4. Find the teacher
    const [teacher] = await db
      .select({
        id: teacherProfiles.id,
        userId: teacherProfiles.userId,
        employeeId: teacherProfiles.employeeId,
        employmentStatus: teacherProfiles.employmentStatus,
        userRole: authUser.role,
        banned: authUser.banned,
        userDeletedAt: authUser.deletedAt,
      })
      .from(teacherProfiles)
      .innerJoin(
        authUser,
        eq(teacherProfiles.userId, authUser.id)
      )
      .where(
        and(
          eq(teacherProfiles.id, id),
          isNull(teacherProfiles.deletedAt),
          isNull(authUser.deletedAt)
        )
      )
      .limit(1);

    if (!teacher) {
      return Response.json(
        { success: false, message: "Teacher not found." },
        { status: 404 }
      );
    }

    // 5. Protect non-teacher accounts
    if (teacher.userRole !== "teacher") {
      return Response.json(
        {
          success: false,
          message: "This account is not a teacher account.",
        },
        { status: 403 }
      );
    }

    // 6. Update Better Auth login status
    const shouldBeBanned = BLOCKED_STATUSES.includes(status);

    if (shouldBeBanned && !teacher.banned) {
      await auth.api.banUser({
        headers: request.headers,
        body: {
          userId: teacher.userId,
          banReason: `Teacher employment status changed to ${status}.`,
        },
      });
    } else if (!shouldBeBanned && teacher.banned) {
      await auth.api.unbanUser({
        headers: request.headers,
        body: {
          userId: teacher.userId,
        },
      });
    }

    // 7. Update teacher employment status
    const [updatedTeacher] = await db
      .update(teacherProfiles)
      .set({
        employmentStatus: status,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(teacherProfiles.id, id),
          isNull(teacherProfiles.deletedAt)
        )
      )
      .returning({
        id: teacherProfiles.id,
        employeeId: teacherProfiles.employeeId,
        employmentStatus: teacherProfiles.employmentStatus,
      });

    if (!updatedTeacher) {
      return Response.json(
        {
          success: false,
          message: "Teacher status could not be updated.",
        },
        { status: 409 }
      );
    }

    return Response.json({
      success: true,
      message: `Teacher status changed to ${status.replace("_", " ")} successfully.`,
      data: updatedTeacher,
    });
  } catch (error) {
    console.error("Teacher status update error:", error);

    return Response.json(
      {
        success: false,
        message: "Something went wrong while updating teacher status.",
      },
      { status: 500 }
    );
  }
}
