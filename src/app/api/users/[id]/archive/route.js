
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db/index.js";
import { user } from "@/db/auth-schema.js";
import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/auth/require-permission";

// PATCH: Archive a user account without permanently deleting its records.
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;

    if (!id || typeof id !== "string") {
      return Response.json(
        { success: false, message: "Invalid user ID." },
        { status: 400 }
      );
    }

    const permission = await requirePermission(
      request,
      "userManagement",
      "delete"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    // Prevent users from archiving their own accounts.
    if (permission.user.id === id) {
      return Response.json(
        {
          success: false,
          message: "You cannot archive your own account.",
        },
        { status: 403 }
      );
    }

    const [existingUser] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        deletedAt: user.deletedAt,
      })
      .from(user)
      .where(eq(user.id, id))
      .limit(1);

    if (!existingUser) {
      return Response.json(
        { success: false, message: "User account not found." },
        { status: 404 }
      );
    }

    // Protect all Super Admin accounts.
    if (existingUser.role === "superAdmin") {
      return Response.json(
        {
          success: false,
          message: "Super Admin accounts cannot be archived.",
        },
        { status: 403 }
      );
    }

    if (existingUser.deletedAt) {
      return Response.json(
        {
          success: false,
          message: "This account is already archived.",
        },
        { status: 409 }
      );
    }

    // Deactivate the account and revoke its active sessions.
    if (permission.user.id !== id) {
      await auth.api.banUser({
        headers: request.headers,
        body: {
          userId: id,
          banReason: "Account archived by Super Admin.",
        },
      });
    }

    // Soft-delete: preserve the account and linked historical records.
    const now = new Date();

    const [archivedUser] = await db
      .update(user)
      .set({
        deletedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(user.id, id),
          isNull(user.deletedAt)
        )
      )
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        deletedAt: user.deletedAt,
      });

    if (!archivedUser) {
      return Response.json(
        {
          success: false,
          message: "Unable to archive this account. Please refresh and try again.",
        },
        { status: 409 }
      );
    }

    return Response.json({
      success: true,
      message: "User account archived successfully.",
      data: archivedUser,
    });
  } catch (error) {
    console.error("PATCH /api/users/[id]/archive error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to archive the user account.",
      },
      { status: 500 }
    );
  }
}
