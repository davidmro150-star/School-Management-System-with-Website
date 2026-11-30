
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
} from "drizzle-orm";

import { db } from "@/db";
import {
  examinations,
  examClassSections,
  examSettings,
  classSections,
  schoolClasses,
} from "@/db/schema";

import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

function canManageExaminations(role) {
  return role === "superAdmin" || role === "principal";
}

function isValidDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

// =====================================================
// GET: FETCH EXAMINATIONS
// =====================================================

export async function GET(request) {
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

    const examList = await db
      .select()
      .from(examinations)
      .where(isNull(examinations.deletedAt))
      .orderBy(desc(examinations.createdAt));

    if (examList.length === 0) {
      return Response.json({
        success: true,
        data: [],
      });
    }

    const examIds = examList.map((exam) => exam.id);

    const sectionRows = await db
      .select({
        examinationId: examClassSections.examinationId,
        examClassSectionId: examClassSections.id,
        classSectionId: classSections.id,
        className: schoolClasses.name,
        sectionName: classSections.name,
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
      .where(inArray(examClassSections.examinationId, examIds))
      .orderBy(
        schoolClasses.numericOrder,
        classSections.name
      );

    const sectionsByExam = new Map();

    for (const row of sectionRows) {
      if (!sectionsByExam.has(row.examinationId)) {
        sectionsByExam.set(row.examinationId, []);
      }

      sectionsByExam.get(row.examinationId).push({
        examClassSectionId: row.examClassSectionId,
        classSectionId: row.classSectionId,
        className: row.className,
        sectionName: row.sectionName,
      });
    }

    const data = examList.map((exam) => ({
      ...exam,
      sections: sectionsByExam.get(exam.id) || [],
    }));

    return Response.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("GET EXAMINATIONS ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to load examinations.",
      },
      { status: 500 }
    );
  }
}

// =====================================================
// POST: CREATE EXAMINATION
// =====================================================

export async function POST(request) {
  try {
    const permission = await requirePermission(
      request,
      "examinations",
      "create"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    if (!canManageExaminations(permission.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to create examinations.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      name,
      examinationType,
      academicYear,
      description,
      startDate,
      endDate,
      passingRule,
      instructions,
      classSectionIds,
    } = body;

    // -----------------------------------------------
    // BASIC VALIDATION
    // -----------------------------------------------

    if (
      typeof name !== "string" ||
      name.trim().length < 3 ||
      name.trim().length > 180
    ) {
      return Response.json(
        {
          success: false,
          message: "Examination name must be between 3 and 180 characters.",
        },
        { status: 400 }
      );
    }

    if (
      typeof examinationType !== "string" ||
      examinationType.trim().length < 1 ||
      examinationType.trim().length > 80
    ) {
      return Response.json(
        {
          success: false,
          message: "Please select a valid examination type.",
        },
        { status: 400 }
      );
    }

    if (
      typeof academicYear !== "string" ||
      !/^\d{4}(?:-\d{4})?$/.test(academicYear.trim())
    ) {
      return Response.json(
        {
          success: false,
          message: "Enter a valid academic year, such as 2026 or 2026-2027.",
        },
        { status: 400 }
      );
    }

    if (
      academicYear.includes("-") &&
      Number(academicYear.split("-")[1]) !==
        Number(academicYear.split("-")[0]) + 1
    ) {
      return Response.json(
        {
          success: false,
          message: "The academic year range must contain consecutive years.",
        },
        { status: 400 }
      );
    }

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return Response.json(
        {
          success: false,
          message: "Please provide valid examination dates.",
        },
        { status: 400 }
      );
    }

    if (endDate < startDate) {
      return Response.json(
        {
          success: false,
          message: "End date cannot be earlier than start date.",
        },
        { status: 400 }
      );
    }

    if (
      !["overall", "component_wise"].includes(passingRule)
    ) {
      return Response.json(
        {
          success: false,
          message: "Please select a valid passing rule.",
        },
        { status: 400 }
      );
    }

    if (
      description !== undefined &&
      (typeof description !== "string" || description.length > 5000)
    ) {
      return Response.json(
        {
          success: false,
          message: "Description cannot exceed 5,000 characters.",
        },
        { status: 400 }
      );
    }

    if (
      instructions !== undefined &&
      (typeof instructions !== "string" || instructions.length > 10000)
    ) {
      return Response.json(
        {
          success: false,
          message: "Instructions cannot exceed 10,000 characters.",
        },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(classSectionIds) ||
      classSectionIds.length === 0 ||
      classSectionIds.length > 30
    ) {
      return Response.json(
        {
          success: false,
          message: "Select at least one class and section.",
        },
        { status: 400 }
      );
    }

    const uniqueSectionIds = [...new Set(classSectionIds)];

    if (uniqueSectionIds.length !== classSectionIds.length) {
      return Response.json(
        {
          success: false,
          message: "Duplicate class sections are not allowed.",
        },
        { status: 400 }
      );
    }

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uniqueSectionIds.every(
      (id) => typeof id === "string" && uuidPattern.test(id)
    )) {
      return Response.json(
        {
          success: false,
          message: "One or more selected class sections are invalid.",
        },
        { status: 400 }
      );
    }

    // -----------------------------------------------
    // CHECK EXAMINATION TYPE
    // -----------------------------------------------

    const [examTypeSetting] = await db
      .select({
        value: examSettings.value,
      })
      .from(examSettings)
      .where(eq(examSettings.key, "exam_types"))
      .limit(1);

    const allowedExamTypes = Array.isArray(examTypeSetting?.value)
      ? examTypeSetting.value
      : [
          "Half Yearly Examination",
          "Annual Examination",
          "Test Examination",
          "Model Test",
        ];

    if (!allowedExamTypes.includes(examinationType.trim())) {
      return Response.json(
        {
          success: false,
          message: "This examination type is not configured in Examination Settings.",
        },
        { status: 400 }
      );
    }

    // -----------------------------------------------
    // CHECK ACTIVE CLASS SECTIONS
    // -----------------------------------------------

    const validSections = await db
      .select({
        id: classSections.id,
      })
      .from(classSections)
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          inArray(classSections.id, uniqueSectionIds),
          eq(classSections.isActive, true),
          eq(schoolClasses.isActive, true)
        )
      );

    if (validSections.length !== uniqueSectionIds.length) {
      return Response.json(
        {
          success: false,
          message: "One or more selected sections are inactive or unavailable.",
        },
        { status: 400 }
      );
    }

    // -----------------------------------------------
    // CREATE EXAMINATION + SECTION ASSIGNMENTS
    // -----------------------------------------------

    const createdExam = await db.transaction(async (tx) => {
      const [exam] = await tx
        .insert(examinations)
        .values({
          name: name.trim(),
          examinationType: examinationType.trim(),
          academicYear: academicYear.trim(),
          description: description?.trim() || null,
          startDate,
          endDate,
          passingRule,
          instructions: instructions?.trim() || null,
          status: "draft",
          createdByUserId: permission.user.id,
        })
        .returning();

      await tx.insert(examClassSections).values(
        uniqueSectionIds.map((classSectionId) => ({
          examinationId: exam.id,
          classSectionId,
        }))
      );

      return exam;
    });

    return Response.json(
      {
        success: true,
        message: "Examination created successfully as a draft.",
        data: createdExam,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE EXAMINATION ERROR:", error);

    if (error.code === "23505") {
      return Response.json(
        {
          success: false,
          message: "This examination or class-section assignment already exists.",
        },
        { status: 409 }
      );
    }

    return Response.json(
      {
        success: false,
        message: "Unable to create examination. Please try again.",
      },
      { status: 500 }
    );
  }
}
