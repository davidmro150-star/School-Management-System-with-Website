
import { eq } from "drizzle-orm";

import { db } from "@/db";
import {
  classPeriods,
  classRoutineEntries,
} from "@/db/schema";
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

export async function PATCH(request, { params }) {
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
          message: "You do not have permission to update periods.",
        },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return Response.json(
        { success: false, message: "Period ID is required." },
        { status: 400 }
      );
    }

    const [existingPeriod] = await db
      .select()
      .from(classPeriods)
      .where(eq(classPeriods.id, id))
      .limit(1);

    if (!existingPeriod) {
      return Response.json(
        { success: false, message: "Period not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const updates = {};

    if (body.name !== undefined) {
      if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.trim().length > 100
      ) {
        return Response.json(
          { success: false, message: "Please provide a valid period name." },
          { status: 400 }
        );
      }

      updates.name = body.name.trim();
    }

    if (body.startTime !== undefined) {
      if (!isValidTime(body.startTime)) {
        return Response.json(
          { success: false, message: "Invalid start time." },
          { status: 400 }
        );
      }

      updates.startTime = body.startTime;
    }

    if (body.endTime !== undefined) {
      if (!isValidTime(body.endTime)) {
        return Response.json(
          { success: false, message: "Invalid end time." },
          { status: 400 }
        );
      }

      updates.endTime = body.endTime;
    }

    const finalStartTime =
      updates.startTime ?? existingPeriod.startTime;

    const finalEndTime =
      updates.endTime ?? existingPeriod.endTime;

    if (finalStartTime >= finalEndTime) {
      return Response.json(
        {
          success: false,
          message: "End time must be later than start time.",
        },
        { status: 400 }
      );
    }

    if (body.periodType !== undefined) {
      if (!["class", "break"].includes(body.periodType)) {
        return Response.json(
          {
            success: false,
            message: "Period type must be class or break.",
          },
          { status: 400 }
        );
      }

      updates.periodType = body.periodType;
    }

    if (body.sortOrder !== undefined) {
      const sortOrder = Number(body.sortOrder);

      if (!Number.isInteger(sortOrder) || sortOrder < 1) {
        return Response.json(
          {
            success: false,
            message: "Display order must be a positive number.",
          },
          { status: 400 }
        );
      }

      updates.sortOrder = sortOrder;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return Response.json(
          {
            success: false,
            message: "Invalid active status.",
          },
          { status: 400 }
        );
      }

      updates.isActive = body.isActive;
    }

    if (Object.keys(updates).length === 0) {
      return Response.json(
        {
          success: false,
          message: "No valid changes were provided.",
        },
        { status: 400 }
      );
    }

    updates.updatedAt = new Date();

    const [updatedPeriod] = await db
      .update(classPeriods)
      .set(updates)
      .where(eq(classPeriods.id, id))
      .returning();

    return Response.json({
      success: true,
      message: "Period updated successfully.",
      data: updatedPeriod,
    });
  } catch (error) {
    console.error("PATCH /api/class-periods/[id] error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to update period.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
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
          message: "You do not have permission to delete periods.",
        },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return Response.json(
        { success: false, message: "Period ID is required." },
        { status: 400 }
      );
    }

    const [existingPeriod] = await db
      .select({ id: classPeriods.id })
      .from(classPeriods)
      .where(eq(classPeriods.id, id))
      .limit(1);

    if (!existingPeriod) {
      return Response.json(
        { success: false, message: "Period not found." },
        { status: 404 }
      );
    }

    const [usedPeriod] = await db
      .select({ id: classRoutineEntries.id })
      .from(classRoutineEntries)
      .where(eq(classRoutineEntries.periodId, id))
      .limit(1);

    if (usedPeriod) {
      return Response.json(
        {
          success: false,
          message:
            "This period is already used in a class routine. Deactivate it instead.",
        },
        { status: 409 }
      );
    }

    await db
      .delete(classPeriods)
      .where(eq(classPeriods.id, id));

    return Response.json({
      success: true,
      message: "Period deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE /api/class-periods/[id] error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to delete period.",
      },
      { status: 500 }
    );
  }
}
