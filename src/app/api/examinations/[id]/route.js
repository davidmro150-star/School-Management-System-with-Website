
import {
  and,
  eq,
  isNull,
} from "drizzle-orm";

import { db } from "@/db";
import {
  examinations,
  examClassSections,
  classSections,
  schoolClasses,
} from "@/db/schema";

import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

function canManageExaminations(role) {
  return role === "superAdmin" || role === "principal";
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getExaminationId(params) {
  const { id } = await params;

  if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
    return null;
  }

  return id;
}

// =====================================================
// GET: FETCH ONE EXAMINATION
// =====================================================

export async function GET(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "examinations",
      "read"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    if (!canManageExaminations(permission.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to view examinations.",
        },
        { status: 403 }
      );
    }

    const id = await getExaminationId(params);

    if (!id) {
      return Response.json(
        { success: false, message: "Invalid examination ID." },
        { status: 400 }
      );
    }

    const [exam] = await db
      .select()
      .from(examinations)
      .where(
        and(
          eq(examinations.id, id),
          isNull(examinations.deletedAt)
        )
      )
      .limit(1);

    if (!exam) {
      return Response.json(
        { success: false, message: "Examination not found." },
        { status: 404 }
      );
    }

    const sectionRows = await db
      .select({
        examClassSectionId: examClassSections.id,
        classSectionId: classSections.id,
        className: schoolClasses.name,
        classNumericOrder: schoolClasses.numericOrder,
        sectionName: classSections.name,
        sectionCapacity: classSections.capacity,
      })
      .from(examClassSections)
      .innerJoin(
        classSections,
        eq(examClassSections.classSectionId, classSections.id)
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(eq(examClassSections.examinationId, id))
      .orderBy(
        schoolClasses.numericOrder,
        classSections.name
      );

    return Response.json({
      success: true,
      data: {
        ...exam,
        sections: sectionRows,
      },
    });
  } catch (error) {
    console.error("GET EXAMINATION DETAILS ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to load examination details.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// PATCH: UPDATE EXAMINATION INFORMATION
// =====================================================

export async function PATCH(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "examinations",
      "update"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    if (!canManageExaminations(permission.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to edit examinations.",
        },
        { status: 403 }
      );
    }

    const id = await getExaminationId(params);

    if (!id) {
      return Response.json(
        { success: false, message: "Invalid examination ID." },
        { status: 400 }
      );
    }

    const [existingExam] = await db
      .select()
      .from(examinations)
      .where(
        and(
          eq(examinations.id, id),
          isNull(examinations.deletedAt)
        )
      )
      .limit(1);

    if (!existingExam) {
      return Response.json(
        { success: false, message: "Examination not found." },
        { status: 404 }
      );
    }

    if (
      existingExam.status === "published" ||
      existingExam.status === "archived"
    ) {
      return Response.json(
        {
          success: false,
          message: "Published or archived examinations cannot be edited.",
        },
        { status: 409 }
      );
    }

    const body = await request.json();

    const name = String(body.name ?? "").trim();
    const examinationType = String(body.examinationType ?? "").trim();
    const academicYear = String(body.academicYear ?? "").trim();
    const description = String(body.description ?? "").trim();
    const instructions = String(body.instructions ?? "").trim();
    const startDate = body.startDate;
    const endDate = body.endDate;
    const passingRule = body.passingRule;

    if (name.length < 3 || name.length > 180) {
      return Response.json(
        {
          success: false,
          message: "Examination name must be between 3 and 180 characters.",
        },
        { status: 400 }
      );
    }

    if (!examinationType || examinationType.length > 80) {
      return Response.json(
        {
          success: false,
          message: "Please provide a valid examination type.",
        },
        { status: 400 }
      );
    }

    if (!/^\d{4}(?:-\d{4})?$/.test(academicYear)) {
      return Response.json(
        {
          success: false,
          message: "Academic year must be YYYY or YYYY-YYYY.",
        },
        { status: 400 }
      );
    }

    if (
      academicYear.includes("-") &&
      Number(academicYear.slice(5)) !==
        Number(academicYear.slice(0, 4)) + 1
    ) {
      return Response.json(
        {
          success: false,
          message: "Academic year range must contain consecutive years.",
        },
        { status: 400 }
      );
    }

    if (
      typeof startDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      typeof endDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate)
    ) {
      return Response.json(
        {
          success: false,
          message: "Please provide valid examination dates.",
        },
        { status: 400 }
      );
    }

    const parsedStart = new Date(`${startDate}T00:00:00.000Z`);
    const parsedEnd = new Date(`${endDate}T00:00:00.000Z`);

    if (
      Number.isNaN(parsedStart.getTime()) ||
      Number.isNaN(parsedEnd.getTime()) ||
      parsedStart.toISOString().slice(0, 10) !== startDate ||
      parsedEnd.toISOString().slice(0, 10) !== endDate ||
      endDate < startDate
    ) {
      return Response.json(
        {
          success: false,
          message: "End date must be on or after the start date.",
        },
        { status: 400 }
      );
    }

    if (!["overall", "component_wise"].includes(passingRule)) {
      return Response.json(
        {
          success: false,
          message: "Please select a valid passing rule.",
        },
        { status: 400 }
      );
    }

    if (description.length > 5000 || instructions.length > 10000) {
      return Response.json(
        {
          success: false,
          message: "Description or instructions exceed the allowed length.",
        },
        { status: 400 }
      );
    }

    await db
      .update(examinations)
      .set({
        name,
        examinationType,
        academicYear,
        description: description || null,
        instructions: instructions || null,
        startDate,
        endDate,
        passingRule,
        updatedAt: new Date(),
      })
      .where(eq(examinations.id, id));

    const [updatedExam] = await db
      .select()
      .from(examinations)
      .where(eq(examinations.id, id))
      .limit(1);

    return Response.json({
      success: true,
      message: "Examination updated successfully.",
      data: updatedExam,
    });
  } catch (error) {
    console.error("UPDATE EXAMINATION ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to update examination.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// DELETE: ARCHIVE EXAMINATION
// =====================================================

export async function DELETE(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "examinations",
      "delete"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    if (permission.user.role !== "superAdmin") {
      return Response.json(
        {
          success: false,
          message: "Only Super Admin can archive examinations.",
        },
        { status: 403 }
      );
    }

    const id = await getExaminationId(params);

    if (!id) {
      return Response.json(
        { success: false, message: "Invalid examination ID." },
        { status: 400 }
      );
    }

    const [existingExam] = await db
      .select()
      .from(examinations)
      .where(
        and(
          eq(examinations.id, id),
          isNull(examinations.deletedAt)
        )
      )
      .limit(1);

    if (!existingExam) {
      return Response.json(
        { success: false, message: "Examination not found." },
        { status: 404 }
      );
    }

    if (existingExam.status === "published") {
      return Response.json(
        {
          success: false,
          message: "Published examinations cannot be archived.",
        },
        { status: 409 }
      );
    }

    await db
      .update(examinations)
      .set({
        status: "archived",
        updatedAt: new Date(),
      })
      .where(eq(examinations.id, id));

    return Response.json({
      success: true,
      message: "Examination archived successfully.",
    });
  } catch (error) {
    console.error("ARCHIVE EXAMINATION ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to archive examination.",
      },
      { status: 500 }
    );
  }
}
