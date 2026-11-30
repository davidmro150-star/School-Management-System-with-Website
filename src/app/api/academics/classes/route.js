
import { eq, asc } from "drizzle-orm";

import { db } from "@/db";
import { schoolClasses, classSections } from "@/db/schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

const allowedManagementRoles = ["superAdmin", "principal"];

function validUUID(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

// GET: Retrieve classes and their sections.
export async function GET(request) {
  try {
    const access = await requirePermission(request, "academics", "read");

    if (!access.authorized) return access.response;

    if (
      !["superAdmin", "principal", "teacher", "accountant"].includes(
        access.user.role
      )
    ) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to view classes.",
        },
        { status: 403 }
      );
    }

    const rows = await db
      .select({
        id: schoolClasses.id,
        name: schoolClasses.name,
        numericOrder: schoolClasses.numericOrder,
        isActive: schoolClasses.isActive,
        sectionId: classSections.id,
        sectionName: classSections.name,
        capacity: classSections.capacity,
        sectionIsActive: classSections.isActive,
      })
      .from(schoolClasses)
      .leftJoin(
        classSections,
        eq(schoolClasses.id, classSections.classId)
      )
      .orderBy(
        asc(schoolClasses.numericOrder),
        asc(classSections.name)
      );

    const classMap = new Map();

    for (const row of rows) {
      if (!classMap.has(row.id)) {
        classMap.set(row.id, {
          id: row.id,
          name: row.name,
          numericOrder: row.numericOrder,
          isActive: row.isActive,
          sections: [],
        });
      }

      if (row.sectionId) {
        classMap.get(row.id).sections.push({
          id: row.sectionId,
          name: row.sectionName,
          capacity: row.capacity,
          isActive: row.sectionIsActive,
        });
      }
    }

    return Response.json({
      success: true,
      data: [...classMap.values()],
    });
  } catch (error) {
    console.error("Get classes error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to load classes.",
      },
      { status: 500 }
    );
  }
}

// POST: Create a class.
export async function POST(request) {
  try {
    const access = await requirePermission(request, "academics", "create");

    if (!access.authorized) return access.response;

    if (!allowedManagementRoles.includes(access.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to create classes.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const numericOrder = Number(body?.numericOrder);

    if (
      !Number.isInteger(numericOrder) ||
      numericOrder < 6 ||
      numericOrder > 10
    ) {
      return Response.json(
        {
          success: false,
          message: "Only Class 6 to Class 10 can be created.",
        },
        { status: 400 }
      );
    }

    const name = `Class ${numericOrder}`;

    const [newClass] = await db
      .insert(schoolClasses)
      .values({
        name,
        numericOrder,
      })
      .onConflictDoNothing({
        target: schoolClasses.name,
      })
      .returning();

    if (!newClass) {
      return Response.json(
        {
          success: false,
          message: `${name} already exists.`,
        },
        { status: 409 }
      );
    }

    return Response.json(
      {
        success: true,
        message: `${name} created successfully.`,
        data: newClass,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create class error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to create class.",
      },
      { status: 500 }
    );
  }
}

// PATCH: Rename a class or activate/deactivate it.
export async function PATCH(request) {
  try {
    const access = await requirePermission(request, "academics", "update");

    if (!access.authorized) return access.response;

    if (!allowedManagementRoles.includes(access.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to update classes.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const classId = body?.classId;

    if (!validUUID(classId)) {
      return Response.json(
        {
          success: false,
          message: "A valid class ID is required.",
        },
        { status: 400 }
      );
    }

    const updates = {
      updatedAt: new Date(),
    };

    if (body.name !== undefined) {
      if (typeof body.name !== "string") {
        return Response.json(
          { success: false, message: "Invalid class name." },
          { status: 400 }
        );
      }

      const name = body.name.trim();

      if (!name || name.length < 2 || name.length > 100) {
        return Response.json(
          {
            success: false,
            message: "Class name must contain 2 to 100 characters.",
          },
          { status: 400 }
        );
      }

      updates.name = name;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return Response.json(
          { success: false, message: "Invalid class status." },
          { status: 400 }
        );
      }

      updates.isActive = body.isActive;
    }

    if (Object.keys(updates).length === 1) {
      return Response.json(
        {
          success: false,
          message: "No changes were provided.",
        },
        { status: 400 }
      );
    }

    const [updatedClass] = await db
      .update(schoolClasses)
      .set(updates)
      .where(eq(schoolClasses.id, classId))
      .returning({
        id: schoolClasses.id,
        name: schoolClasses.name,
        numericOrder: schoolClasses.numericOrder,
        isActive: schoolClasses.isActive,
        updatedAt: schoolClasses.updatedAt,
      });

    if (!updatedClass) {
      return Response.json(
        {
          success: false,
          message: "Class not found.",
        },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      message: "Class updated successfully.",
      data: updatedClass,
    });
  } catch (error) {
    if (error?.code === "23505") {
      return Response.json(
        {
          success: false,
          message: "A class with this name already exists.",
        },
        { status: 409 }
      );
    }

    console.error("Update class error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to update class.",
      },
      { status: 500 }
    );
  }
}
