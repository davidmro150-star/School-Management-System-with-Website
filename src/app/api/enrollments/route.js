
import { NextResponse } from "next/server";
import {
  and,
  desc,
  eq,
  ilike,
  isNull,
  or,
} from "drizzle-orm";

import { db } from "@/db";
import {
  students,
  studentEnrollments,
  classSections,
  schoolClasses,
} from "@/db/schema";

import { requirePermission } from "@/lib/auth/require-permission";

const ACADEMIC_YEAR_REGEX = /^\d{4}(-\d{4})?$/;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonError(message, status = 400) {
  return NextResponse.json(
    {
      success: false,
      message,
    },
    { status }
  );
}

function normalizeAcademicYear(value) {
  return String(value ?? "").trim();
}

function isValidAcademicYear(value) {
  if (!ACADEMIC_YEAR_REGEX.test(value)) {
    return false;
  }

  if (value.includes("-")) {
    const [start, end] = value.split("-").map(Number);
    return end === start + 1;
  }

  return true;
}

function getNextAcademicYear(value) {
  if (value.includes("-")) {
    const [, end] = value.split("-").map(Number);
    return `${end}-${end + 1}`;
  }

  return String(Number(value) + 1);
}

function getPreviousAcademicYear(value) {
  if (value.includes("-")) {
    const [start] = value.split("-").map(Number);
    return `${start - 1}-${start}`;
  }

  return String(Number(value) - 1);
}

function isUniqueConstraintError(error) {
  return (
    error?.code === "23505" ||
    error?.cause?.code === "23505"
  );
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : "";
}

// --------------------------------------------------
// GET /api/enrollments
//
// Default: active enrollment records.
// ?history=true: includes inactive and archived records.
// --------------------------------------------------

export async function GET(request) {
  try {
    const permission = await requirePermission(
      request,
      "enrollments",
      "read"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const { searchParams } = new URL(request.url);

    const academicYear = normalizeAcademicYear(
      searchParams.get("academicYear")
    );

    const classSectionId = searchParams.get("classSectionId");
    const search = searchParams.get("search")?.trim() || "";
    const history = searchParams.get("history") === "true";

    if (
      academicYear &&
      !isValidAcademicYear(academicYear)
    ) {
      return jsonError("Invalid academic year.");
    }

    if (
      classSectionId &&
      !UUID_REGEX.test(classSectionId)
    ) {
      return jsonError("Invalid class section ID.");
    }

    const conditions = [
      isNull(students.deletedAt),
    ];

    if (!history) {
      conditions.push(
        eq(studentEnrollments.isActive, true)
      );
    }

    if (academicYear) {
      conditions.push(
        eq(studentEnrollments.academicYear, academicYear)
      );
    }

    if (classSectionId) {
      conditions.push(
        eq(studentEnrollments.classSectionId, classSectionId)
      );
    }

    if (search) {
      conditions.push(
        or(
          ilike(students.admissionNumber, `%${search}%`),
          ilike(students.firstName, `%${search}%`),
          ilike(students.lastName, `%${search}%`),
          ilike(studentEnrollments.rollNumber, `%${search}%`)
        )
      );
    }

    const data = await db
      .select({
        enrollmentId: studentEnrollments.id,
        studentId: students.id,
        admissionNumber: students.admissionNumber,
        firstName: students.firstName,
        lastName: students.lastName,
        photoUrl: students.photoUrl,
        studentStatus: students.status,

        academicYear: studentEnrollments.academicYear,
        rollNumber: studentEnrollments.rollNumber,
        isActive: studentEnrollments.isActive,
        enrolledAt: studentEnrollments.enrolledAt,

        archivedAt: studentEnrollments.archivedAt,
        archivedByUserId: studentEnrollments.archivedByUserId,
        archiveReason: studentEnrollments.archiveReason,

        classSectionId: classSections.id,
        sectionName: classSections.name,
        classId: schoolClasses.id,
        className: schoolClasses.name,
        classNumericOrder: schoolClasses.numericOrder,
      })
      .from(studentEnrollments)
      .innerJoin(
        students,
        eq(studentEnrollments.studentId, students.id)
      )
      .innerJoin(
        classSections,
        eq(studentEnrollments.classSectionId, classSections.id)
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(and(...conditions))
      .orderBy(
        desc(studentEnrollments.academicYear),
        desc(studentEnrollments.createdAt)
      );

    return NextResponse.json({
      success: true,
      data,
      total: data.length,
    });
  } catch (error) {
    console.error("GET /api/enrollments error:", error);

    return jsonError(
      "Unable to load enrollment records.",
      500
    );
  }
}

// --------------------------------------------------
// POST /api/enrollments
//
// action: enroll
// action: transfer
// action: promote
// --------------------------------------------------

export async function POST(request) {
  try {
    const body = await request.json();

    const action = String(body.action || "enroll").trim();

    const permissionAction = {
      enroll: "create",
      transfer: "transfer",
      promote: "promote",
    }[action];

    if (!permissionAction) {
      return jsonError("Invalid enrollment action.");
    }

    const permission = await requirePermission(
      request,
      "enrollments",
      permissionAction
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const studentId = String(body.studentId || "").trim();
    const classSectionId = String(body.classSectionId || "").trim();
    const academicYear = normalizeAcademicYear(body.academicYear);
    const rollNumber = String(body.rollNumber || "").trim();

    if (!UUID_REGEX.test(studentId)) {
      return jsonError("Please select a valid student.");
    }

    if (!UUID_REGEX.test(classSectionId)) {
      return jsonError("Please select a valid class section.");
    }

    if (!isValidAcademicYear(academicYear)) {
      return jsonError(
        "Academic year must be YYYY or YYYY-YYYY, with consecutive years."
      );
    }

    if (!rollNumber) {
      return jsonError("Roll number is required.");
    }

    if (rollNumber.length > 30) {
      return jsonError(
        "Roll number cannot exceed 30 characters."
      );
    }

    const result = await db.transaction(async (tx) => {
      // Lock the student to prevent simultaneous enrollment changes.
      const [student] = await tx
        .select({
          id: students.id,
          admissionNumber: students.admissionNumber,
          firstName: students.firstName,
          lastName: students.lastName,
          status: students.status,
        })
        .from(students)
        .where(
          and(
            eq(students.id, studentId),
            isNull(students.deletedAt)
          )
        )
        .for("update");

      if (!student) {
        throw new Error("STUDENT_NOT_FOUND");
      }

      const [targetSection] = await tx
        .select({
          id: classSections.id,
          name: classSections.name,
          capacity: classSections.capacity,
          isActive: classSections.isActive,
          classId: schoolClasses.id,
          className: schoolClasses.name,
          classIsActive: schoolClasses.isActive,
        })
        .from(classSections)
        .innerJoin(
          schoolClasses,
          eq(classSections.classId, schoolClasses.id)
        )
        .where(eq(classSections.id, classSectionId));

      if (
        !targetSection ||
        !targetSection.isActive ||
        !targetSection.classIsActive
      ) {
        throw new Error("INVALID_TARGET_SECTION");
      }

      const [existingEnrollment] = await tx
        .select()
        .from(studentEnrollments)
        .where(
          and(
            eq(studentEnrollments.studentId, studentId),
            eq(studentEnrollments.academicYear, academicYear),
            eq(studentEnrollments.isActive, true)
          )
        )
        .for("update");

      if (action === "enroll" && existingEnrollment) {
        throw new Error("ENROLLMENT_ALREADY_EXISTS");
      }

      if (action === "transfer") {
        if (!existingEnrollment) {
          throw new Error("SOURCE_ENROLLMENT_NOT_FOUND");
        }

        if (
          existingEnrollment.classSectionId === classSectionId &&
          existingEnrollment.rollNumber === rollNumber
        ) {
          throw new Error("NO_ENROLLMENT_CHANGE");
        }

        // Preserve the previous placement as normal history.
        await tx
          .update(studentEnrollments)
          .set({
            isActive: false,
            updatedAt: new Date(),
          })
          .where(
            eq(studentEnrollments.id, existingEnrollment.id)
          );
      }

      if (action === "promote") {
        if (existingEnrollment) {
          throw new Error("ENROLLMENT_ALREADY_EXISTS");
        }

        const previousAcademicYear =
          getPreviousAcademicYear(academicYear);

        const [previousEnrollment] = await tx
          .select({
            id: studentEnrollments.id,
            academicYear: studentEnrollments.academicYear,
          })
          .from(studentEnrollments)
          .where(
            and(
              eq(studentEnrollments.studentId, studentId),
              eq(
                studentEnrollments.academicYear,
                previousAcademicYear
              ),
              eq(studentEnrollments.isActive, true)
            )
          )
          .limit(1);

        if (!previousEnrollment) {
          throw new Error("PREVIOUS_ENROLLMENT_NOT_FOUND");
        }

        if (
          getNextAcademicYear(previousEnrollment.academicYear) !==
          academicYear
        ) {
          throw new Error("INVALID_PROMOTION_YEAR");
        }
      }

      const [newEnrollment] = await tx
        .insert(studentEnrollments)
        .values({
          studentId,
          classSectionId,
          academicYear,
          rollNumber,
          isActive: true,
          enrolledAt: new Date(),
        })
        .returning();

      return {
        student,
        enrollment: newEnrollment,
        targetSection,
      };
    });

    const successMessage = {
      enroll: "Student enrolled successfully.",
      transfer:
        "Student transferred successfully. Previous enrollment history has been preserved.",
      promote:
        "Student promoted successfully. Previous academic year records have been preserved.",
    }[action];

    return NextResponse.json({
      success: true,
      message: successMessage,
      data: result,
    });
  } catch (error) {
    const message = getErrorMessage(error);

    const errors = {
      STUDENT_NOT_FOUND: ["Student not found.", 404],
      INVALID_TARGET_SECTION: [
        "The selected class or section is inactive or unavailable.",
        400,
      ],
      ENROLLMENT_ALREADY_EXISTS: [
        "This student already has an active enrollment for this academic year.",
        409,
      ],
      SOURCE_ENROLLMENT_NOT_FOUND: [
        "No active enrollment was found for this student in the selected academic year.",
        404,
      ],
      NO_ENROLLMENT_CHANGE: [
        "The student is already enrolled in this section with this roll number.",
        400,
      ],
      PREVIOUS_ENROLLMENT_NOT_FOUND: [
        "The student does not have an active enrollment in the previous academic year.",
        400,
      ],
      INVALID_PROMOTION_YEAR: [
        "Promotion must be to the immediately following academic year.",
        400,
      ],
    };

    if (errors[message]) {
      return jsonError(...errors[message]);
    }

    if (isUniqueConstraintError(error)) {
      return jsonError(
        "This roll number is already assigned in the selected section and academic year, or an active enrollment already exists.",
        409
      );
    }

    console.error("POST /api/enrollments error:", error);

    return jsonError(
      "Unable to complete the enrollment operation.",
      500
    );
  }
}

// --------------------------------------------------
// PATCH /api/enrollments
//
// action: edit
// action: archive
// action: restore
//
// Edit changes the roll number only.
// Class/section changes must use Transfer.
// --------------------------------------------------

export async function PATCH(request) {
  try {
    const body = await request.json();

    const action = String(body.action || "").trim();

    const permissionAction = {
      edit: "update",
      archive: "archive",
      restore: "restore",
    }[action];

    if (!permissionAction) {
      return jsonError("Invalid enrollment management action.");
    }

    const permission = await requirePermission(
      request,
      "enrollments",
      permissionAction
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const enrollmentId = String(body.enrollmentId || "").trim();

    if (!UUID_REGEX.test(enrollmentId)) {
      return jsonError("Please select a valid enrollment record.");
    }

    if (action === "edit") {
      const rollNumber = String(body.rollNumber ?? "").trim();

      if (!rollNumber) {
        return jsonError("Roll number is required.");
      }

      if (rollNumber.length > 30) {
        return jsonError(
          "Roll number cannot exceed 30 characters."
        );
      }

      const updatedEnrollment = await db.transaction(async (tx) => {
        const [enrollment] = await tx
          .select()
          .from(studentEnrollments)
          .where(eq(studentEnrollments.id, enrollmentId))
          .for("update");

        if (!enrollment) {
          throw new Error("ENROLLMENT_NOT_FOUND");
        }

        if (!enrollment.isActive || enrollment.archivedAt) {
          throw new Error("ENROLLMENT_NOT_ACTIVE");
        }

        if (enrollment.rollNumber === rollNumber) {
          throw new Error("NO_ENROLLMENT_CHANGE");
        }

        const [updated] = await tx
          .update(studentEnrollments)
          .set({
            rollNumber,
            updatedAt: new Date(),
          })
          .where(eq(studentEnrollments.id, enrollmentId))
          .returning();

        return updated;
      });

      return NextResponse.json({
        success: true,
        message: "Enrollment roll number updated successfully.",
        data: updatedEnrollment,
      });
    }

    if (action === "archive") {
      const archiveReason = String(body.reason || "").trim();

      if (archiveReason.length > 500) {
        return jsonError(
          "Archive reason cannot exceed 500 characters."
        );
      }

      const archivedEnrollment = await db.transaction(async (tx) => {
        const [enrollment] = await tx
          .select()
          .from(studentEnrollments)
          .where(eq(studentEnrollments.id, enrollmentId))
          .for("update");

        if (!enrollment) {
          throw new Error("ENROLLMENT_NOT_FOUND");
        }

        if (!enrollment.isActive) {
          throw new Error("ENROLLMENT_NOT_ACTIVE");
        }

        const [updated] = await tx
          .update(studentEnrollments)
          .set({
            isActive: false,
            archivedAt: new Date(),
            archivedByUserId: String(permission.user.id),
            archiveReason: archiveReason || null,
            updatedAt: new Date(),
          })
          .where(eq(studentEnrollments.id, enrollmentId))
          .returning();

        return updated;
      });

      return NextResponse.json({
        success: true,
        message:
          "Enrollment archived successfully. The record and its history have been preserved.",
        data: archivedEnrollment,
      });
    }

    if (action === "restore") {
      const restoredEnrollment = await db.transaction(async (tx) => {
        const [enrollment] = await tx
          .select()
          .from(studentEnrollments)
          .where(eq(studentEnrollments.id, enrollmentId))
          .for("update");

        if (!enrollment) {
          throw new Error("ENROLLMENT_NOT_FOUND");
        }

        if (enrollment.isActive || !enrollment.archivedAt) {
          throw new Error("ENROLLMENT_NOT_ARCHIVED");
        }

        const [student] = await tx
          .select({
            id: students.id,
          })
          .from(students)
          .where(
            and(
              eq(students.id, enrollment.studentId),
              isNull(students.deletedAt)
            )
          );

        if (!student) {
          throw new Error("STUDENT_NOT_FOUND");
        }

        // Do not restore if another active enrollment exists
        // for this student and academic year.
        const [existingActiveEnrollment] = await tx
          .select({
            id: studentEnrollments.id,
          })
          .from(studentEnrollments)
          .where(
            and(
              eq(
                studentEnrollments.studentId,
                enrollment.studentId
              ),
              eq(
                studentEnrollments.academicYear,
                enrollment.academicYear
              ),
              eq(studentEnrollments.isActive, true)
            )
          )
          .limit(1);

        if (existingActiveEnrollment) {
          throw new Error("ACTIVE_ENROLLMENT_EXISTS");
        }

        // The original class and section must still be active.
        const [targetSection] = await tx
          .select({
            id: classSections.id,
            isActive: classSections.isActive,
            classIsActive: schoolClasses.isActive,
          })
          .from(classSections)
          .innerJoin(
            schoolClasses,
            eq(classSections.classId, schoolClasses.id)
          )
          .where(
            eq(classSections.id, enrollment.classSectionId)
          );

        if (
          !targetSection ||
          !targetSection.isActive ||
          !targetSection.classIsActive
        ) {
          throw new Error("RESTORE_SECTION_UNAVAILABLE");
        }

        const [updated] = await tx
          .update(studentEnrollments)
          .set({
            isActive: true,
            archivedAt: null,
            archivedByUserId: null,
            archiveReason: null,
            updatedAt: new Date(),
          })
          .where(eq(studentEnrollments.id, enrollmentId))
          .returning();

        return updated;
      });

      return NextResponse.json({
        success: true,
        message: "Enrollment restored successfully.",
        data: restoredEnrollment,
      });
    }

    return jsonError("Invalid enrollment management action.");
  } catch (error) {
    const message = getErrorMessage(error);

    const errors = {
      ENROLLMENT_NOT_FOUND: [
        "Enrollment record not found.",
        404,
      ],
      ENROLLMENT_NOT_ACTIVE: [
        "This enrollment is not active and cannot be edited or archived again.",
        409,
      ],
      NO_ENROLLMENT_CHANGE: [
        "The new roll number is the same as the current roll number.",
        400,
      ],
      ENROLLMENT_NOT_ARCHIVED: [
        "This record is not an archived enrollment and cannot be restored.",
        409,
      ],
      STUDENT_NOT_FOUND: [
        "The student no longer exists or has been archived.",
        404,
      ],
      ACTIVE_ENROLLMENT_EXISTS: [
        "This student already has another active enrollment for this academic year. Resolve that enrollment before restoring this record.",
        409,
      ],
      RESTORE_SECTION_UNAVAILABLE: [
        "The original class or section is inactive or unavailable. Activate it before restoring this enrollment.",
        409,
      ],
    };

    if (errors[message]) {
      return jsonError(...errors[message]);
    }

    if (isUniqueConstraintError(error)) {
      return jsonError(
        "This roll number is already assigned in the selected section and academic year.",
        409
      );
    }

    console.error("PATCH /api/enrollments error:", error);

    return jsonError(
      "Unable to update the enrollment record.",
      500
    );
  }
}
