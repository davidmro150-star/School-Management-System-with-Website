
import { asc } from "drizzle-orm";

import { db } from "@/db";
import { classPeriods } from "@/db/schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

function canManagePeriods(role) {
  return ["superAdmin", "principal"].includes(role);
}

function isValidTime(value) {
  return (
    typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  );
}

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

    if (!canManagePeriods(auth.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to view periods.",
        },
        { status: 403 }
      );
    }

    const data = await db
      .select()
      .from(classPeriods)
      .orderBy(asc(classPeriods.sortOrder));

    return Response.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("GET /api/class-periods error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to load periods.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const auth = await requirePermission(
      request,
      "academics",
      "manage"
    );

    if (!auth.authorized) {
      return auth.response;
    }

    if (!canManagePeriods(auth.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to create periods.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const startTime = body.startTime;
    const endTime = body.endTime;

    const periodType =
      typeof body.periodType === "string"
        ? body.periodType.trim().toLowerCase()
        : "class";

    const sortOrder = Number(body.sortOrder ?? 1);

    if (!name || name.length > 100) {
      return Response.json(
        {
          success: false,
          message: "Period name is required and must not exceed 100 characters.",
        },
        { status: 400 }
      );
    }

    if (!isValidTime(startTime) || !isValidTime(endTime)) {
      return Response.json(
        {
          success: false,
          message: "Please provide valid start and end times.",
        },
        { status: 400 }
      );
    }

    if (startTime >= endTime) {
      return Response.json(
        {
          success: false,
          message: "End time must be later than start time.",
        },
        { status: 400 }
      );
    }

    if (!["class", "break"].includes(periodType)) {
      return Response.json(
        {
          success: false,
          message: "Period type must be class or break.",
        },
        { status: 400 }
      );
    }

    if (!Number.isInteger(sortOrder) || sortOrder < 1) {
      return Response.json(
        {
          success: false,
          message: "Display order must be a positive number.",
        },
        { status: 400 }
      );
    }

    const [createdPeriod] = await db
      .insert(classPeriods)
      .values({
        name,
        startTime,
        endTime,
        periodType,
        sortOrder,
      })
      .returning();

    return Response.json(
      {
        success: true,
        message: "Period created successfully.",
        data: createdPeriod,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/class-periods error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to create period.",
      },
      { status: 500 }
    );
  }
}
