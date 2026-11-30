
import { and, eq, ilike, ne } from "drizzle-orm";

import { db } from "@/db";
import { subjects } from "@/db/schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

function canManageSubjects(role) {
  return ["superAdmin", "principal"].includes(role);
}

function isValidId(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    id
  );
}

function isValidColor(color) {
  return (
    typeof color === "string" &&
    /^#[0-9A-Fa-f]{6}$/.test(color)
  );
}

export async function GET(request, { params }) {
  try {
    const auth = await requirePermission(request, "academics", "read");

    if (!auth.authorized) return auth.response;

    if (!canManageSubjects(auth.user.role)) {
      return Response.json(
        { success: false, message: "Permission denied." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!isValidId(id)) {
      return Response.json(
        { success: false, message: "Invalid subject ID." },
        { status: 400 }
      );
    }

    const [subject] = await db
      .select()
      .from(subjects)
      .where(eq(subjects.id, id))
      .limit(1);

    if (!subject) {
      return Response.json(
        { success: false, message: "Subject not found." },
        { status: 404 }
      );
    }

    return Response.json({ success: true, data: subject });
  } catch (error) {
    console.error("GET /api/subjects/[id] error:", error);

    return Response.json(
      { success: false, message: "Failed to load subject." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requirePermission(request, "academics", "manage");

    if (!auth.authorized) return auth.response;

    if (!canManageSubjects(auth.user.role)) {
      return Response.json(
        { success: false, message: "Permission denied." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!isValidId(id)) {
      return Response.json(
        { success: false, message: "Invalid subject ID." },
        { status: 400 }
      );
    }

    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json(
        { success: false, message: "Invalid request body." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select()
      .from(subjects)
      .where(eq(subjects.id, id))
      .limit(1);

    if (!existing) {
      return Response.json(
        { success: false, message: "Subject not found." },
        { status: 404 }
      );
    }

    const updates = {};

    if (Object.hasOwn(body, "name")) {
      if (typeof body.name !== "string") {
        return Response.json(
          { success: false, message: "Invalid subject name." },
          { status: 400 }
        );
      }

      const name = body.name.trim();

      if (name.length < 2 || name.length > 150) {
        return Response.json(
          {
            success: false,
            message: "Subject name must be between 2 and 150 characters.",
          },
          { status: 400 }
        );
      }

      updates.name = name;
    }

    if (Object.hasOwn(body, "code")) {
      if (typeof body.code !== "string") {
        return Response.json(
          { success: false, message: "Invalid subject code." },
          { status: 400 }
        );
      }

      const code = body.code.trim().toUpperCase();

      if (!code || code.length > 50) {
        return Response.json(
          {
            success: false,
            message: "Subject code is required and must not exceed 50 characters.",
          },
          { status: 400 }
        );
      }

      const duplicate = await db
        .select({ id: subjects.id })
        .from(subjects)
        .where(
          and(
            ilike(subjects.code, code),
            ne(subjects.id, id)
          )
        )
        .limit(1);

      if (duplicate.length > 0) {
        return Response.json(
          {
            success: false,
            message: "Another subject already uses this code.",
          },
          { status: 409 }
        );
      }

      updates.code = code;
    }

    if (Object.hasOwn(body, "description")) {
      if (
        body.description !== null &&
        typeof body.description !== "string"
      ) {
        return Response.json(
          { success: false, message: "Invalid description." },
          { status: 400 }
        );
      }

      const description =
        typeof body.description === "string"
          ? body.description.trim()
          : "";

      if (description.length > 5000) {
        return Response.json(
          {
            success: false,
            message: "Description must not exceed 5000 characters.",
          },
          { status: 400 }
        );
      }

      updates.description = description || null;
    }

    if (Object.hasOwn(body, "color")) {
      if (!isValidColor(body.color)) {
        return Response.json(
          {
            success: false,
            message: "Please select a valid subject color.",
          },
          { status: 400 }
        );
      }

      updates.color = body.color.toUpperCase();
    }

    if (Object.hasOwn(body, "isActive")) {
      if (typeof body.isActive !== "boolean") {
        return Response.json(
          { success: false, message: "Invalid subject status." },
          { status: 400 }
        );
      }

      updates.isActive = body.isActive;
    }

    if (Object.keys(updates).length === 0) {
      return Response.json(
        { success: false, message: "No valid changes provided." },
        { status: 400 }
      );
    }

    updates.updatedAt = new Date();

    const [updatedSubject] = await db
      .update(subjects)
      .set(updates)
      .where(eq(subjects.id, id))
      .returning();

    return Response.json({
      success: true,
      message: "Subject updated successfully.",
      data: updatedSubject,
    });
  } catch (error) {
    console.error("PATCH /api/subjects/[id] error:", error);

    return Response.json(
      { success: false, message: "Failed to update subject." },
      { status: 500 }
    );
  }
}
