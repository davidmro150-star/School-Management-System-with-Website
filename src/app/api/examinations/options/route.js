
import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db";
import {
  classSections,
  schoolClasses,
  examSettings,
} from "@/db/schema";

import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

function canViewExaminationOptions(role) {
  return ["superAdmin", "principal"].includes(role);
}

// =====================================================
// GET: EXAMINATION CREATION OPTIONS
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

    if (!canViewExaminationOptions(permission.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to access examination options.",
        },
        { status: 403 }
      );
    }

    // -----------------------------------------------
    // ACTIVE CLASSES AND SECTIONS
    // -----------------------------------------------

    const sectionRows = await db
      .select({
        classId: schoolClasses.id,
        className: schoolClasses.name,
        numericOrder: schoolClasses.numericOrder,
        sectionId: classSections.id,
        sectionName: classSections.name,
        capacity: classSections.capacity,
      })
      .from(schoolClasses)
      .innerJoin(
        classSections,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          eq(schoolClasses.isActive, true),
          eq(classSections.isActive, true)
        )
      )
      .orderBy(
        asc(schoolClasses.numericOrder),
        asc(classSections.name)
      );

    // -----------------------------------------------
    // GROUP SECTIONS BY CLASS
    // -----------------------------------------------

    const classMap = new Map();

    for (const row of sectionRows) {
      if (!classMap.has(row.classId)) {
        classMap.set(row.classId, {
          id: row.classId,
          name: row.className,
          numericOrder: row.numericOrder,
          sections: [],
        });
      }

      classMap.get(row.classId).sections.push({
        id: row.sectionId,
        name: row.sectionName,
        capacity: row.capacity,
      });
    }

    const classes = Array.from(classMap.values());

    // -----------------------------------------------
    // EXAMINATION SETTINGS
    // -----------------------------------------------

    const settingsRows = await db
      .select({
        key: examSettings.key,
        value: examSettings.value,
      })
      .from(examSettings);

    const settingsMap = Object.fromEntries(
      settingsRows.map((setting) => [
        setting.key,
        setting.value,
      ])
    );

    const examTypes = Array.isArray(settingsMap.exam_types)
      ? settingsMap.exam_types
      : [
          "Half Yearly Examination",
          "Annual Examination",
          "Test Examination",
          "Model Test",
        ];

    const defaultPassingRule = [
      "overall",
      "component_wise",
    ].includes(settingsMap.default_passing_rule)
      ? settingsMap.default_passing_rule
      : "overall";

    return Response.json({
      success: true,
      data: {
        classes,
        examTypes,
        defaultPassingRule,
      },
    });
  } catch (error) {
    console.error("GET EXAMINATION OPTIONS ERROR:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to load examination creation options.",
      },
      { status: 500 }
    );
  }
}
