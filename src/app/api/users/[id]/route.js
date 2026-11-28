
import {
  and,
  eq,
  isNull,
} from "drizzle-orm";

import { db } from "@/db/index.js";
import { user } from "@/db/auth-schema.js";
import { requirePermission } from "@/lib/auth/require-permission";

// GET: Retrieve one non-archived user's account details.
export async function GET(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "userManagement",
      "read"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const { id } = await params;

    if (!id || typeof id !== "string") {
      return Response.json(
        {
          success: false,
          message: "Invalid user ID.",
        },
        { status: 400 }
      );
    }

    const [existingUser] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        banned: user.banned,
        banReason: user.banReason,
        banExpires: user.banExpires,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
      .from(user)
      .where(
        and(
          eq(user.id, id),
          isNull(user.deletedAt)
        )
      )
      .limit(1);

    if (!existingUser) {
      return Response.json(
        {
          success: false,
          message: "User account not found or has been archived.",
        },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      data: existingUser,
    });
  } catch (error) {
    console.error("GET /api/users/[id] error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to retrieve user details.",
      },
      { status: 500 }
    );
  }
}

// PATCH: Update basic information of a non-archived account.
export async function PATCH(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "userManagement",
      "update"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const { id } = await params;

    if (!id || typeof id !== "string") {
      return Response.json(
        {
          success: false,
          message: "Invalid user ID.",
        },
        { status: 400 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        {
          success: false,
          message: "Invalid request data.",
        },
        { status: 400 }
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return Response.json(
        {
          success: false,
          message: "Invalid request data.",
        },
        { status: 400 }
      );
    }

    // Only name and email may be changed.
    const allowedFields = ["name", "email"];
    const suppliedFields = Object.keys(body);

    if (
      suppliedFields.length === 0 ||
      suppliedFields.some((field) => !allowedFields.includes(field))
    ) {
      return Response.json(
        {
          success: false,
          message: "Only name and email can be updated.",
        },
        { status: 400 }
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
      .where(
        and(
          eq(user.id, id),
          isNull(user.deletedAt)
        )
      )
      .limit(1);

    if (!existingUser) {
      return Response.json(
        {
          success: false,
          message: "User account not found or has been archived.",
        },
        { status: 404 }
      );
    }

    if (existingUser.role === "superAdmin") {
      return Response.json(
        {
          success: false,
          message: "Super Admin accounts cannot be modified through this endpoint.",
        },
        { status: 403 }
      );
    }

    const updateData = {};

    if (Object.hasOwn(body, "name")) {
      if (typeof body.name !== "string") {
        return Response.json(
          {
            success: false,
            message: "Name must be a valid string.",
          },
          { status: 400 }
        );
      }

      const name = body.name.trim();

      if (name.length < 2 || name.length > 100) {
        return Response.json(
          {
            success: false,
            message: "Name must contain between 2 and 100 characters.",
          },
          { status: 400 }
        );
      }

      updateData.name = name;
    }

    if (Object.hasOwn(body, "email")) {
      if (typeof body.email !== "string") {
        return Response.json(
          {
            success: false,
            message: "Email must be a valid string.",
          },
          { status: 400 }
        );
      }

      const email = body.email.trim().toLowerCase();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(email) || email.length > 254) {
        return Response.json(
          {
            success: false,
            message: "Please provide a valid email address.",
          },
          { status: 400 }
        );
      }

      if (email !== existingUser.email.toLowerCase()) {
        const [duplicateUser] = await db
          .select({
            id: user.id,
          })
          .from(user)
          .where(eq(user.email, email))
          .limit(1);

        if (duplicateUser) {
          return Response.json(
            {
              success: false,
              message: "An account with this email address already exists.",
            },
            { status: 409 }
          );
        }

        updateData.email = email;
        updateData.emailVerified = false;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return Response.json(
        {
          success: false,
          message: "No changes were provided.",
        },
        { status: 400 }
      );
    }

    updateData.updatedAt = new Date();

    const [updatedUser] = await db
      .update(user)
      .set(updateData)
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
        emailVerified: user.emailVerified,
        banned: user.banned,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      });

    if (!updatedUser) {
      return Response.json(
        {
          success: false,
          message: "The account could not be updated. Please refresh and try again.",
        },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      message: "User account updated successfully.",
      data: updatedUser,
    });
  } catch (error) {
    if (error?.code === "23505") {
      return Response.json(
        {
          success: false,
          message: "An account with this email address already exists.",
        },
        { status: 409 }
      );
    }

    console.error("PATCH /api/users/[id] error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to update the user account.",
      },
      { status: 500 }
    );
  }
}
