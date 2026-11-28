
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { teacherProfiles } from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/auth/require-permission";

export async function PATCH(request, { params }) {
  try {
    // 1. Check permission
    const permission = await requirePermission(
      request,
      "staff",
      "delete"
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

    // 3. Prevent users from archiving themselves
    const currentUserId = permission.user.id;

    const [teacher] = await db
      .select({
        id: teacherProfiles.id,
        userId: teacherProfiles.userId,
        employeeId: teacherProfiles.employeeId,
        userRole: authUser.role,
        banned: authUser.banned,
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
        { success: false, message: "Teacher not found or already archived." },
        { status: 404 }
      );
    }

    if (teacher.userRole !== "teacher") {
      return Response.json(
        {
          success: false,
          message: "This account is not a teacher account.",
        },
        { status: 403 }
      );
    }

    if (teacher.userId === currentUserId) {
      return Response.json(
        {
          success: false,
          message: "You cannot archive your own account.",
        },
        { status: 403 }
      );
    }

    // 4. Block teacher login before archiving
    if (!teacher.banned) {
      await auth.api.banUser({
        headers: request.headers,
        body: {
          userId: teacher.userId,
          banReason: "Teacher account archived by an authorized administrator.",
        },
      });
    }

    // 5. Archive profile and user account together
    const archivedAt = new Date();

    const result = await db.transaction(async (tx) => {
      const [updatedProfile] = await tx
        .update(teacherProfiles)
        .set({
          deletedAt: archivedAt,
          updatedAt: archivedAt,
        })
        .where(
          and(
            eq(teacherProfiles.id, id),
            isNull(teacherProfiles.deletedAt)
          )
        )
        .returning({ id: teacherProfiles.id });

      if (!updatedProfile) {
        throw new Error("Teacher profile could not be archived.");
      }

      const [updatedUser] = await tx
        .update(authUser)
        .set({
          deletedAt: archivedAt,
          updatedAt: archivedAt,
        })
        .where(
          and(
            eq(authUser.id, teacher.userId),
            eq(authUser.role, "teacher"),
            isNull(authUser.deletedAt)
          )
        )
        .returning({ id: authUser.id });

      if (!updatedUser) {
        throw new Error("Teacher user account could not be archived.");
      }

      return {
        profileId: updatedProfile.id,
        userId: updatedUser.id,
      };
    });

    return Response.json({
      success: true,
      message: "Teacher archived successfully. Academic history has been preserved.",
      data: {
        id: result.profileId,
        employeeId: teacher.employeeId,
        archivedAt: archivedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Teacher archive error:", error);

    return Response.json(
      {
        success: false,
        message: "Something went wrong while archiving the teacher.",
      },
      { status: 500 }
    );
  }
}
