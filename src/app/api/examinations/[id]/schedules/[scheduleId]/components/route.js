
import {
  and,
  asc,
  eq,
  isNull,
} from "drizzle-orm";

import { db } from "@/db";

import {
  examinations,
  examClassSections,
  examSchedules,
  examMarkComponents,
  examMarks,
} from "@/db/schema";

import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const LOCKED_EXAM_STATUSES = [
  "completed",
  "published",
  "archived",
];

function errorResponse(message, status = 400) {
  return Response.json(
    {
      success: false,
      message,
    },
    { status }
  );
}

async function getRouteIds(params) {
  const { id, scheduleId } = await params;

  if (
    typeof id !== "string" ||
    !UUID_PATTERN.test(id) ||
    typeof scheduleId !== "string" ||
    !UUID_PATTERN.test(scheduleId)
  ) {
    return null;
  }

  return {
    examinationId: id,
    scheduleId,
  };
}

function canManageExaminations(role) {
  return ["superAdmin", "principal"].includes(role);
}

async function getScheduleContext(
  examinationId,
  scheduleId
) {
  const [row] = await db
    .select({
      examinationId: examinations.id,
      examinationName: examinations.name,
      examinationStatus: examinations.status,
      scheduleId: examSchedules.id,
      examClassSectionId: examSchedules.examClassSectionId,
      subjectId: examSchedules.subjectId,
      examDate: examSchedules.examDate,
      scheduleStatus: examSchedules.status,
    })
    .from(examSchedules)
    .innerJoin(
      examClassSections,
      eq(
        examSchedules.examClassSectionId,
        examClassSections.id
      )
    )
    .innerJoin(
      examinations,
      eq(
        examClassSections.examinationId,
        examinations.id
      )
    )
    .where(
      and(
        eq(examinations.id, examinationId),
        eq(examSchedules.id, scheduleId),
        isNull(examinations.deletedAt)
      )
    )
    .limit(1);

  return row || null;
}

async function hasMarksEntered(scheduleId) {
  const [record] = await db
    .select({
      id: examMarks.id,
    })
    .from(examMarks)
    .where(
      eq(examMarks.examScheduleId, scheduleId)
    )
    .limit(1);

  return Boolean(record);
}

function validateComponents(components) {
  if (
    !Array.isArray(components) ||
    components.length < 1 ||
    components.length > 20
  ) {
    return {
      valid: false,
      message: "Provide between 1 and 20 marks components.",
    };
  }

  const normalizedNames = new Set();
  const validated = [];

  for (let index = 0; index < components.length; index++) {
    const component = components[index];

    if (
      !component ||
      typeof component !== "object" ||
      Array.isArray(component)
    ) {
      return {
        valid: false,
        message: `Component ${index + 1} is invalid.`,
      };
    }

    const name =
      typeof component.name === "string"
        ? component.name.trim()
        : "";

    if (!name || name.length > 100) {
      return {
        valid: false,
        message: `Component ${index + 1} must have a name between 1 and 100 characters.`,
      };
    }

    const normalizedName = name.toLowerCase();

    if (normalizedNames.has(normalizedName)) {
      return {
        valid: false,
        message: `Duplicate component name: ${name}.`,
      };
    }

    normalizedNames.add(normalizedName);

    const fullMarks = Number(component.fullMarks);
    const passMarks = Number(component.passMarks);

    if (
      !Number.isFinite(fullMarks) ||
      !Number.isInteger(fullMarks) ||
      fullMarks < 1 ||
      fullMarks > 100000
    ) {
      return {
        valid: false,
        message: `Full marks for ${name} must be a positive whole number.`,
      };
    }

    if (
      !Number.isFinite(passMarks) ||
      !Number.isInteger(passMarks) ||
      passMarks < 0 ||
      passMarks > fullMarks
    ) {
      return {
        valid: false,
        message: `Pass marks for ${name} must be between 0 and its full marks.`,
      };
    }

    validated.push({
      name,
      fullMarks,
      passMarks,
      sortOrder: index + 1,
      isActive: component.isActive !== false,
    });
  }

  return {
    valid: true,
    components: validated,
  };
}

// =====================================================
// GET: LOAD MARKS COMPONENTS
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
      return errorResponse(
        "You do not have permission to view marks components.",
        403
      );
    }

    const ids = await getRouteIds(params);

    if (!ids) {
      return errorResponse(
        "Invalid examination or schedule ID."
      );
    }

    const context = await getScheduleContext(
      ids.examinationId,
      ids.scheduleId
    );

    if (!context) {
      return errorResponse(
        "Examination schedule not found.",
        404
      );
    }

    const components = await db
      .select({
        id: examMarkComponents.id,
        name: examMarkComponents.name,
        fullMarks: examMarkComponents.fullMarks,
        passMarks: examMarkComponents.passMarks,
        sortOrder: examMarkComponents.sortOrder,
        isActive: examMarkComponents.isActive,
      })
      .from(examMarkComponents)
      .where(
        eq(
          examMarkComponents.examScheduleId,
          ids.scheduleId
        )
      )
      .orderBy(
        asc(examMarkComponents.sortOrder),
        asc(examMarkComponents.name)
      );

    const totalFullMarks = components
      .filter((item) => item.isActive)
      .reduce(
        (total, item) =>
          total + Number(item.fullMarks || 0),
        0
      );

    const totalPassMarks = components
      .filter((item) => item.isActive)
      .reduce(
        (total, item) =>
          total + Number(item.passMarks || 0),
        0
      );

    return Response.json({
      success: true,
      data: {
        examination: {
          id: context.examinationId,
          name: context.examinationName,
          status: context.examinationStatus,
        },
        schedule: {
          id: context.scheduleId,
          subjectId: context.subjectId,
          examDate: context.examDate,
          status: context.scheduleStatus,
        },
        components,
        totals: {
          fullMarks: totalFullMarks,
          passMarks: totalPassMarks,
        },
        locked:
          LOCKED_EXAM_STATUSES.includes(
            context.examinationStatus
          ) ||
          (await hasMarksEntered(ids.scheduleId)),
      },
    });
  } catch (error) {
    console.error(
      "GET EXAMINATION MARK COMPONENTS ERROR:",
      error
    );

    return errorResponse(
      "Unable to load marks components.",
      500
    );
  }
}

// =====================================================
// PUT: SAVE MARKS COMPONENTS
// =====================================================

export async function PUT(request, { params }) {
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
      return errorResponse(
        "You do not have permission to update marks components.",
        403
      );
    }

    const ids = await getRouteIds(params);

    if (!ids) {
      return errorResponse(
        "Invalid examination or schedule ID."
      );
    }

    const context = await getScheduleContext(
      ids.examinationId,
      ids.scheduleId
    );

    if (!context) {
      return errorResponse(
        "Examination schedule not found.",
        404
      );
    }

    if (
      LOCKED_EXAM_STATUSES.includes(
        context.examinationStatus
      )
    ) {
      return errorResponse(
        "Marks components cannot be changed after the examination is completed, published, or archived.",
        409
      );
    }

    if (await hasMarksEntered(ids.scheduleId)) {
      return errorResponse(
        "Marks components are locked because marks entry has already started.",
        409
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request.");
    }

    const result = validateComponents(body?.components);

    if (!result.valid) {
      return errorResponse(result.message);
    }

    const components = result.components;

    const activeComponents = components.filter(
      (component) => component.isActive
    );

    if (activeComponents.length === 0) {
      return errorResponse(
        "At least one component must be active."
      );
    }

    const totalFullMarks = activeComponents.reduce(
      (total, item) => total + item.fullMarks,
      0
    );

    const totalPassMarks = activeComponents.reduce(
      (total, item) => total + item.passMarks,
      0
    );

    await db.transaction(async (tx) => {
      const existing = await tx
        .select({
          id: examMarkComponents.id,
          name: examMarkComponents.name,
        })
        .from(examMarkComponents)
        .where(
          eq(
            examMarkComponents.examScheduleId,
            ids.scheduleId
          )
        );

      const existingByName = new Map(
        existing.map((item) => [
          item.name.trim().toLowerCase(),
          item,
        ])
      );

      const retainedIds = new Set();

      for (const component of components) {
        const existingComponent = existingByName.get(
          component.name.toLowerCase()
        );

        if (existingComponent) {
          retainedIds.add(existingComponent.id);

          await tx
            .update(examMarkComponents)
            .set({
              name: component.name,
              fullMarks: component.fullMarks,
              passMarks: component.passMarks,
              sortOrder: component.sortOrder,
              isActive: component.isActive,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(
                  examMarkComponents.id,
                  existingComponent.id
                ),
                eq(
                  examMarkComponents.examScheduleId,
                  ids.scheduleId
                )
              )
            );
        } else {
          const [created] = await tx
            .insert(examMarkComponents)
            .values({
              examScheduleId: ids.scheduleId,
              name: component.name,
              fullMarks: component.fullMarks,
              passMarks: component.passMarks,
              sortOrder: component.sortOrder,
              isActive: component.isActive,
            })
            .returning({
              id: examMarkComponents.id,
            });

          if (created?.id) {
            retainedIds.add(created.id);
          }
        }
      }

      // Preserve omitted components as inactive records.
      for (const item of existing) {
        if (!retainedIds.has(item.id)) {
          await tx
            .update(examMarkComponents)
            .set({
              isActive: false,
              updatedAt: new Date(),
            })
            .where(
              eq(examMarkComponents.id, item.id)
            );
        }
      }
    });

    const savedComponents = await db
      .select({
        id: examMarkComponents.id,
        name: examMarkComponents.name,
        fullMarks: examMarkComponents.fullMarks,
        passMarks: examMarkComponents.passMarks,
        sortOrder: examMarkComponents.sortOrder,
        isActive: examMarkComponents.isActive,
      })
      .from(examMarkComponents)
      .where(
        eq(
          examMarkComponents.examScheduleId,
          ids.scheduleId
        )
      )
      .orderBy(
        asc(examMarkComponents.sortOrder),
        asc(examMarkComponents.name)
      );

    return Response.json({
      success: true,
      message: "Marks components saved successfully.",
      data: {
        components: savedComponents,
        totals: {
          fullMarks: totalFullMarks,
          passMarks: totalPassMarks,
        },
      },
    });
  } catch (error) {
    console.error(
      "SAVE EXAMINATION MARK COMPONENTS ERROR:",
      error
    );

    return errorResponse(
      "Unable to save marks components.",
      500
    );
  }
}
