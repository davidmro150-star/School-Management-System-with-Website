
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { examSettings } from "@/db/schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

const DEFAULT_SETTINGS = {
  examTypes: [
    "Half Yearly Examination",
    "Annual Examination",
    "Test Examination",
    "Model Test",
  ],
  defaultPassingRule: "overall",
  resultDisplay: {
    showGrade: true,
    showGradePoint: true,
    showPosition: true,
    showSubjectBreakdown: true,
  },
  generalInstructions: "",
};

const ALLOWED_ROLES = ["superAdmin", "principal"];

function canManageExamSettings(role) {
  return ALLOWED_ROLES.includes(role);
}

function validateSettings(body) {
  if (
    !Array.isArray(body.examTypes) ||
    body.examTypes.length === 0 ||
    body.examTypes.length > 20
  ) {
    return "Add between 1 and 20 examination types.";
  }

  const examTypes = body.examTypes.map((type) =>
    typeof type === "string" ? type.trim() : ""
  );

  if (
    examTypes.some(
      (type) => !type || type.length > 80
    )
  ) {
    return "Each examination type must be between 1 and 80 characters.";
  }

  if (
    new Set(examTypes.map((type) => type.toLowerCase())).size !==
    examTypes.length
  ) {
    return "Examination types must be unique.";
  }

  if (
    !["overall", "component_wise"].includes(
      body.defaultPassingRule
    )
  ) {
    return "Invalid default passing rule.";
  }

  const display = body.resultDisplay;

  if (
    !display ||
    typeof display !== "object" ||
    Array.isArray(display)
  ) {
    return "Invalid result display settings.";
  }

  const displayKeys = [
    "showGrade",
    "showGradePoint",
    "showPosition",
    "showSubjectBreakdown",
  ];

  for (const key of displayKeys) {
    if (typeof display[key] !== "boolean") {
      return `Invalid result display option: ${key}.`;
    }
  }

  if (
    typeof body.generalInstructions !== "string" ||
    body.generalInstructions.length > 10000
  ) {
    return "General instructions must be text and cannot exceed 10,000 characters.";
  }

  return null;
}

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

    if (!canManageExamSettings(permission.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to manage examination settings.",
        },
        { status: 403 }
      );
    }

    const rows = await db
      .select()
      .from(examSettings);

    const settings = { ...DEFAULT_SETTINGS };

    for (const row of rows) {
      if (row.key === "exam_types") {
        settings.examTypes = row.value;
      }

      if (row.key === "default_passing_rule") {
        settings.defaultPassingRule = row.value;
      }

      if (row.key === "result_display") {
        settings.resultDisplay = {
          ...DEFAULT_SETTINGS.resultDisplay,
          ...row.value,
        };
      }

      if (row.key === "general_instructions") {
        settings.generalInstructions = row.value;
      }
    }

    return Response.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error("Get examination settings error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to load examination settings.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const permission = await requirePermission(
      request,
      "examinations",
      "update"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    if (!canManageExamSettings(permission.user.role)) {
      return Response.json(
        {
          success: false,
          message: "You do not have permission to update examination settings.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const validationError = validateSettings(body);

    if (validationError) {
      return Response.json(
        {
          success: false,
          message: validationError,
        },
        { status: 400 }
      );
    }

    const updatedAt = new Date();
    const updatedByUserId = permission.user.id;

    const settingsToSave = [
      {
        key: "exam_types",
        value: body.examTypes.map((type) => type.trim()),
        description: "Available examination types",
      },
      {
        key: "default_passing_rule",
        value: body.defaultPassingRule,
        description: "Default examination passing rule",
      },
      {
        key: "result_display",
        value: body.resultDisplay,
        description: "Student result display preferences",
      },
      {
        key: "general_instructions",
        value: body.generalInstructions.trim(),
        description: "General examination instructions",
      },
    ];

    await db.transaction(async (tx) => {
      for (const setting of settingsToSave) {
        await tx
          .insert(examSettings)
          .values({
            ...setting,
            updatedByUserId,
            createdAt: updatedAt,
            updatedAt,
          })
          .onConflictDoUpdate({
            target: examSettings.key,
            set: {
              value: setting.value,
              description: setting.description,
              updatedByUserId,
              updatedAt,
            },
          });
      }
    });

    return Response.json({
      success: true,
      message: "Examination settings saved successfully.",
    });
  } catch (error) {
    console.error("Update examination settings error:", error);

    return Response.json(
      {
        success: false,
        message: "Unable to save examination settings.",
      },
      { status: 500 }
    );
  }
}
