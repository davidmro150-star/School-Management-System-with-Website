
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
    { success: false, message },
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
    const [start, end] = value.split("-").map(Number);
    return `${end}-${end + 1}`;
  }

  return String(Number(value) + 1);
}

function isUniqueConstraintError(error) {
  return (
    error?.code === "23505" ||
    error?.cause?.code === "23505"
  );
}

// GET /api/enrollments
// Default: current active enrollment records.
// ?history=true: includes previous inactive enrollment records.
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
      conditions.push(eq(studentEnrollments.isActive, true));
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
      const searchCondition = or(
        ilike(students.admissionNumber, `%${search}%`),
        ilike(students.firstName, `%${search}%`),
        ilike(students.lastName, `%${search}%`),
        ilike(studentEnrollments.rollNumber, `%${search}%`)
      );

      conditions.push(searchCondition);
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

// POST /api/enrollments
//
// action: "enroll"   -> enroll an existing student.
// action: "transfer" -> transfer within the same academic year.
// action: "promote"  -> enroll into the next academic year.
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
      // Lock the student row to prevent simultaneous enrollment
      // operations for the same student.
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

        // Preserve the previous record as inactive history.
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
          academicYear.includes("-")
            ? `${Number(academicYear.split("-")[0]) - 1}-${Number(academicYear.split("-")[0])}`
            : String(Number(academicYear) - 1);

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
      transfer: "Student transferred successfully. Previous enrollment history has been preserved.",
      promote: "Student promoted successfully. Previous academic year records have been preserved.",
    }[action];

    return NextResponse.json({
      success: true,
      message: successMessage,
      data: result,
    });
  } catch (error) {
    if (error.message === "STUDENT_NOT_FOUND") {
      return jsonError("Student not found.", 404);
    }

    if (error.message === "INVALID_TARGET_SECTION") {
      return jsonError(
        "The selected class or section is inactive or unavailable."
      );
    }

    if (error.message === "ENROLLMENT_ALREADY_EXISTS") {
      return jsonError(
        "This student already has an active enrollment for this academic year."
      );
    }

    if (error.message === "SOURCE_ENROLLMENT_NOT_FOUND") {
      return jsonError(
        "No active enrollment was found for this student in the selected academic year."
      );
    }

    if (error.message === "NO_ENROLLMENT_CHANGE") {
      return jsonError(
        "The student is already enrolled in this section with this roll number."
      );
    }

    if (error.message === "PREVIOUS_ENROLLMENT_NOT_FOUND") {
      return jsonError(
        "The student does not have an active enrollment in the previous academic year."
      );
    }

    if (error.message === "INVALID_PROMOTION_YEAR") {
      return jsonError(
        "Promotion must be to the immediately following academic year."
      );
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
