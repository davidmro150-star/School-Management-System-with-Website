
import { asc, eq, ilike } from "drizzle-orm";

import { db } from "@/db";
import { subjects } from "@/db/schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

const DEFAULT_SUBJECT_COLOR = "#2563EB";

function canManageSubjects(role) {
  return ["superAdmin", "principal"].includes(role);
}

function isValidColor(color) {
  return (
    typeof color === "string" &&
    /^#[0-9A-Fa-f]{6}$/.test(color)
  );
}

export async function GET(request) {
  try {
    const auth = await requirePermission(request, "academics", "read");

    if (!auth.authorized) return auth.response;

    if (!canManageSubjects(auth.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to view subject management.",
        },
        { status: 403 }
      );
    }

    const data = await db
      .select()
      .from(subjects)
      .orderBy(asc(subjects.name));

    return Response.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("GET /api/subjects error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to load subjects.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const auth = await requirePermission(request, "academics", "manage");

    if (!auth.authorized) return auth.response;

    if (!canManageSubjects(auth.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to create subjects.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const code =
      typeof body.code === "string"
        ? body.code.trim().toUpperCase()
        : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const color =
      body.color === undefined
        ? DEFAULT_SUBJECT_COLOR
        : body.color;

    if (!name || name.length < 2 || name.length > 150) {
      return Response.json(
        {
          success: false,
          message: "Subject name must be between 2 and 150 characters.",
        },
        { status: 400 }
      );
    }

    if (!code || code.length > 50) {
      return Response.json(
        {
          success: false,
          message: "A subject code is required and must not exceed 50 characters.",
        },
        { status: 400 }
      );
    }

    if (description.length > 5000) {
      return Response.json(
        {
          success: false,
          message: "Description must not exceed 5000 characters.",
        },
        { status: 400 }
      );
    }

    if (!isValidColor(color)) {
      return Response.json(
        {
          success: false,
          message: "Please select a valid subject color.",
        },
        { status: 400 }
      );
    }

    const existingSubject = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(ilike(subjects.code, code))
      .limit(1);

    if (existingSubject.length > 0) {
      return Response.json(
        {
          success: false,
          message: "A subject with this code already exists.",
        },
        { status: 409 }
      );
    }

    const [createdSubject] = await db
      .insert(subjects)
      .values({
        name,
        code,
        description: description || null,
        color: color.toUpperCase(),
      })
      .returning();

    return Response.json(
      {
        success: true,
        message: "Subject created successfully.",
        data: createdSubject,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/subjects error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to create subject.",
      },
      { status: 500 }
    );
  }
}
