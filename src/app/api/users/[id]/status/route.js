
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db/index.js";
import { user } from "@/db/auth-schema.js";
import { auth } from "@/lib/auth";
import { requirePermission } from "@/lib/auth/require-permission";

// PATCH: Activate or deactivate a non-archived user account.
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;

    if (!id || typeof id !== "string") {
      return Response.json(
        { success: false, message: "Invalid user ID." },
        { status: 400 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { success: false, message: "Invalid request data." },
        { status: 400 }
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      !["active", "inactive"].includes(body.status)
    ) {
      return Response.json(
        {
          success: false,
          message: "Status must be either active or inactive.",
        },
        { status: 400 }
      );
    }

    const isActivating = body.status === "active";
    const requiredAction = isActivating ? "activate" : "deactivate";

    const permission = await requirePermission(
      request,
      "userManagement",
      requiredAction
    );

    if (!permission.authorized) {
      return permission.response;
    }

    // Prevent self-deactivation.
    if (permission.user.id === id && !isActivating) {
      return Response.json(
        {
          success: false,
          message: "You cannot deactivate your own account.",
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
        banned: user.banned,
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

    // Archived accounts cannot be activated or deactivated.
    if (existingUser.deletedAt) {
      return Response.json(
        {
          success: false,
          message: "Archived accounts cannot be activated or deactivated.",
        },
        { status: 409 }
      );
    }

    // Protect all Super Admin accounts.
    if (existingUser.role === "superAdmin") {
      return Response.json(
        {
          success: false,
          message: "Super Admin accounts cannot be activated or deactivated here.",
        },
        { status: 403 }
      );
    }

    const currentlyActive = existingUser.banned !== true;

    if (currentlyActive === isActivating) {
      return Response.json({
        success: true,
        message: `This account is already ${body.status}.`,
        data: {
          id: existingUser.id,
          name: existingUser.name,
          email: existingUser.email,
          role: existingUser.role,
          status: body.status,
        },
      });
    }

    if (!isActivating) {
      const reason =
        typeof body.reason === "string" ? body.reason.trim() : "";

      if (reason.length > 500) {
        return Response.json(
          {
            success: false,
            message: "Deactivation reason cannot exceed 500 characters.",
          },
          { status: 400 }
        );
      }

      await auth.api.banUser({
        headers: request.headers,
        body: {
          userId: id,
          banReason: reason || "Account deactivated by Super Admin.",
        },
      });
    } else {
      await auth.api.unbanUser({
        headers: request.headers,
        body: {
          userId: id,
        },
      });
    }

    // Verify status and ensure the account is still not archived.
    const [updatedUser] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        banned: user.banned,
        deletedAt: user.deletedAt,
      })
      .from(user)
      .where(
        and(
          eq(user.id, id),
          isNull(user.deletedAt)
        )
      )
      .limit(1);

    if (!updatedUser) {
      throw new Error("Unable to verify the updated account status.");
    }

    const updatedStatus =
      updatedUser.banned === true ? "inactive" : "active";

    if (updatedStatus !== body.status) {
      throw new Error("Account status update could not be verified.");
    }

    return Response.json({
      success: true,
      message: `User account ${
        isActivating ? "activated" : "deactivated"
      } successfully.`,
      data: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        status: updatedStatus,
      },
    });
  } catch (error) {
    console.error("PATCH /api/users/[id]/status error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to update the user account status.",
      },
      { status: 500 }
    );
  }
}
