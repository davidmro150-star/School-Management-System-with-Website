
import {
  and,
  asc,
  eq,
  inArray,
  isNull,
} from "drizzle-orm";

import { db } from "@/db";

import {
  examinations,
  examClassSections,
  examSchedules,
  examMarkComponents,
  examMarks,
  students,
  studentEnrollments,
  classSections,
  schoolClasses,
  subjects,
} from "@/db/schema";

import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function jsonError(message, status = 400) {
  return Response.json(
    {
      success: false,
      message,
    },
    { status }
  );
}

function canReviewMarks(role) {
  return ["superAdmin", "principal"].includes(role);
}

function isLockedExamination(status) {
  return ["completed", "published", "archived"].includes(
    String(status || "").toLowerCase()
  );
}

async function getRouteIds(params) {
  const resolved = await params;

  return {
    examinationId: resolved?.id,
    scheduleId: resolved?.scheduleId,
  };
}

async function getScheduleContext(examinationId, scheduleId) {
  const [record] = await db
    .select({
      examinationId: examinations.id,
      examinationName: examinations.name,
      academicYear: examinations.academicYear,
      examinationStatus: examinations.status,

      examClassSectionId: examClassSections.id,
      classSectionId: examClassSections.classSectionId,

      scheduleId: examSchedules.id,
      examDate: examSchedules.examDate,
      startTime: examSchedules.startTime,
      endTime: examSchedules.endTime,
      scheduleStatus: examSchedules.status,

      subjectName: subjects.name,
      subjectCode: subjects.code,

      className: schoolClasses.name,
      sectionName: classSections.name,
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
    .innerJoin(
      classSections,
      eq(
        examClassSections.classSectionId,
        classSections.id
      )
    )
    .innerJoin(
      schoolClasses,
      eq(classSections.classId, schoolClasses.id)
    )
    .innerJoin(
      subjects,
      eq(examSchedules.subjectId, subjects.id)
    )
    .where(
      and(
        eq(examinations.id, examinationId),
        eq(examSchedules.id, scheduleId),
        isNull(examinations.deletedAt)
      )
    )
    .limit(1);

  return record || null;
}

async function getActiveComponents(scheduleId) {
  return db
    .select({
      id: examMarkComponents.id,
      name: examMarkComponents.name,
      fullMarks: examMarkComponents.fullMarks,
      passMarks: examMarkComponents.passMarks,
      sortOrder: examMarkComponents.sortOrder,
    })
    .from(examMarkComponents)
    .where(
      and(
        eq(examMarkComponents.examScheduleId, scheduleId),
        eq(examMarkComponents.isActive, true)
      )
    )
    .orderBy(
      asc(examMarkComponents.sortOrder),
      asc(examMarkComponents.name)
    );
}

async function getActiveStudents(classSectionId, academicYear) {
  return db
    .select({
      enrollmentId: studentEnrollments.id,
      studentId: students.id,
      admissionNumber: students.admissionNumber,
      firstName: students.firstName,
      lastName: students.lastName,
      photoUrl: students.photoUrl,
      rollNumber: studentEnrollments.rollNumber,
    })
    .from(studentEnrollments)
    .innerJoin(
      students,
      eq(studentEnrollments.studentId, students.id)
    )
    .where(
      and(
        eq(studentEnrollments.classSectionId, classSectionId),
        eq(studentEnrollments.academicYear, academicYear),
        eq(studentEnrollments.isActive, true),
        isNull(students.deletedAt)
      )
    )
    .orderBy(
      asc(studentEnrollments.rollNumber),
      asc(students.firstName),
      asc(students.lastName)
    );
}

function validateSubmittedMarks(mark, components) {
  if (!mark || !mark.componentMarks || typeof mark.componentMarks !== "object") {
    return false;
  }

  if (
    Array.isArray(mark.componentMarks) ||
    mark.componentMarks === null
  ) {
    return false;
  }

  let calculatedTotal = 0;

  for (const component of components) {
    const value = mark.componentMarks[component.id];

    if (
      typeof value !== "number" ||
      !Number.isSafeInteger(value) ||
      value < 0 ||
      value > Number(component.fullMarks)
    ) {
      return false;
    }

    calculatedTotal += value;
  }

  return (
    Number.isSafeInteger(mark.totalMarks) &&
    mark.totalMarks === calculatedTotal
  );
}

// =====================================================
// GET: LOAD MARKS FOR PRINCIPAL / SUPER ADMIN REVIEW
// =====================================================

export async function GET(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "results",
      "read"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const user = permission.user;

    if (!canReviewMarks(user.role)) {
      return jsonError(
        "Only the Principal or Super Admin can review submitted marks.",
        403
      );
    }

    const { examinationId, scheduleId } =
      await getRouteIds(params);

    if (
      !UUID_REGEX.test(examinationId || "") ||
      !UUID_REGEX.test(scheduleId || "")
    ) {
      return jsonError("Invalid examination or schedule ID.");
    }

    const record = await getScheduleContext(
      examinationId,
      scheduleId
    );

    if (!record) {
      return jsonError("Examination schedule not found.", 404);
    }

    const [components, studentsList, existingMarks] =
      await Promise.all([
        getActiveComponents(scheduleId),

        getActiveStudents(
          record.classSectionId,
          record.academicYear
        ),

        db
          .select({
            id: examMarks.id,
            studentEnrollmentId: examMarks.studentEnrollmentId,
            componentMarks: examMarks.componentMarks,
            totalMarks: examMarks.totalMarks,
            status: examMarks.status,
            remarks: examMarks.remarks,
            enteredByUserId: examMarks.enteredByUserId,
            submittedAt: examMarks.submittedAt,
            approvedByUserId: examMarks.approvedByUserId,
            approvedAt: examMarks.approvedAt,
          })
          .from(examMarks)
          .where(eq(examMarks.examScheduleId, scheduleId)),
      ]);

    const marksMap = new Map(
      existingMarks.map((item) => [
        item.studentEnrollmentId,
        item,
      ])
    );

    const reviewStudents = studentsList.map((student) => {
      const mark = marksMap.get(student.enrollmentId);

      return {
        ...student,
        marksRecordId: mark?.id || null,
        componentMarks: mark?.componentMarks || {},
        totalMarks: mark?.totalMarks ?? null,
        status: mark?.status || "not_entered",
        remarks: mark?.remarks || "",
        enteredByUserId: mark?.enteredByUserId || null,
        submittedAt: mark?.submittedAt || null,
        approvedByUserId: mark?.approvedByUserId || null,
        approvedAt: mark?.approvedAt || null,
      };
    });

    const submittedCount = reviewStudents.filter(
      (student) => student.status === "submitted"
    ).length;

    const approvedCount = reviewStudents.filter(
      (student) => student.status === "approved"
    ).length;

    const draftCount = reviewStudents.filter(
      (student) => student.status === "draft"
    ).length;

    const notEnteredCount = reviewStudents.filter(
      (student) => student.status === "not_entered"
    ).length;

    return Response.json({
      success: true,
      data: {
        examination: {
          id: record.examinationId,
          name: record.examinationName,
          academicYear: record.academicYear,
          status: record.examinationStatus,
        },

        schedule: {
          id: record.scheduleId,
          examDate: record.examDate,
          startTime: record.startTime,
          endTime: record.endTime,
          status: record.scheduleStatus,
        },

        class: {
          name: record.className,
          sectionName: record.sectionName,
          classSectionId: record.classSectionId,
        },

        subject: {
          name: record.subjectName,
          code: record.subjectCode,
        },

        components,
        students: reviewStudents,

        summary: {
          totalStudents: reviewStudents.length,
          totalComponents: components.length,
          submitted: submittedCount,
          approved: approvedCount,
          draft: draftCount,
          notEntered: notEnteredCount,
        },

        canApprove:
          !isLockedExamination(record.examinationStatus) &&
          record.scheduleStatus !== "cancelled" &&
          submittedCount > 0 &&
          draftCount === 0 &&
          notEnteredCount === 0,
      },
    });
  } catch (error) {
    console.error("GET MARKS REVIEW ERROR:", error);

    return jsonError(
      "Unable to load marks for review.",
      500
    );
  }
}

// =====================================================
// POST: APPROVE SUBMITTED MARKS
// =====================================================

export async function POST(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "results",
      "approve"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const user = permission.user;

    if (!canReviewMarks(user.role)) {
      return jsonError(
        "Only the Principal or Super Admin can approve marks.",
        403
      );
    }

    const { examinationId, scheduleId } =
      await getRouteIds(params);

    if (
      !UUID_REGEX.test(examinationId || "") ||
      !UUID_REGEX.test(scheduleId || "")
    ) {
      return jsonError("Invalid examination or schedule ID.");
    }

    const record = await getScheduleContext(
      examinationId,
      scheduleId
    );

    if (!record) {
      return jsonError("Examination schedule not found.", 404);
    }

    if (isLockedExamination(record.examinationStatus)) {
      return jsonError(
        "Marks cannot be approved because this examination is locked.",
        409
      );
    }

    if (record.scheduleStatus === "cancelled") {
      return jsonError(
        "Marks cannot be approved for a cancelled schedule.",
        409
      );
    }

    const components = await getActiveComponents(scheduleId);

    if (components.length === 0) {
      return jsonError(
        "No active marks components are configured for this subject.",
        409
      );
    }

    const studentsList = await getActiveStudents(
      record.classSectionId,
      record.academicYear
    );

    if (studentsList.length === 0) {
      return jsonError(
        "There are no active students in this class section.",
        409
      );
    }

    const now = new Date();

    const result = await db.transaction(async (tx) => {
      // Lock the schedule to prevent simultaneous approval attempts.
      const [lockedSchedule] = await tx
        .select({
          id: examSchedules.id,
        })
        .from(examSchedules)
        .where(eq(examSchedules.id, scheduleId))
        .for("update");

      if (!lockedSchedule) {
        throw new Error("SCHEDULE_NOT_FOUND");
      }

      // Lock all marks belonging to this schedule.
      const existingMarks = await tx
        .select({
          id: examMarks.id,
          studentEnrollmentId: examMarks.studentEnrollmentId,
          componentMarks: examMarks.componentMarks,
          totalMarks: examMarks.totalMarks,
          status: examMarks.status,
        })
        .from(examMarks)
        .where(eq(examMarks.examScheduleId, scheduleId))
        .for("update");

      const marksMap = new Map(
        existingMarks.map((mark) => [
          mark.studentEnrollmentId,
          mark,
        ])
      );

      const submittedRecords = [];

      // Every active student must have complete submitted or
      // already-approved marks before the register can be approved.
      for (const student of studentsList) {
        const mark = marksMap.get(student.enrollmentId);

        if (!mark) {
          throw new Error("INCOMPLETE_CLASS_REGISTER");
        }

        if (
          mark.status !== "submitted" &&
          mark.status !== "approved"
        ) {
          throw new Error("INCOMPLETE_CLASS_REGISTER");
        }

        if (!validateSubmittedMarks(mark, components)) {
          throw new Error("INVALID_SUBMITTED_MARKS");
        }

        if (mark.status === "submitted") {
          submittedRecords.push(mark);
        }
      }

      if (submittedRecords.length === 0) {
        throw new Error("NO_PENDING_MARKS");
      }

      const submittedIds = submittedRecords.map(
        (mark) => mark.id
      );

      const approvedRecords = await tx
        .update(examMarks)
        .set({
          status: "approved",
          approvedByUserId: user.id,
          approvedAt: now,
          updatedAt: now,
        })
        .where(
          and(
            eq(examMarks.examScheduleId, scheduleId),
            inArray(examMarks.id, submittedIds),
            eq(examMarks.status, "submitted")
          )
        )
        .returning({
          id: examMarks.id,
          studentEnrollmentId: examMarks.studentEnrollmentId,
          status: examMarks.status,
          approvedAt: examMarks.approvedAt,
        });

      if (approvedRecords.length !== submittedRecords.length) {
        throw new Error("APPROVAL_CONFLICT");
      }

      return approvedRecords;
    });

    return Response.json({
      success: true,
      message: `Successfully approved marks for ${result.length} students.`,
      data: {
        approvedCount: result.length,
        status: "approved",
        approvedAt: now,
        records: result,
      },
    });
  } catch (error) {
    if (error?.message === "SCHEDULE_NOT_FOUND") {
      return jsonError("Examination schedule not found.", 404);
    }

    if (error?.message === "INCOMPLETE_CLASS_REGISTER") {
      return jsonError(
        "The class register is incomplete. Every active student must have submitted or approved marks.",
        409
      );
    }

    if (error?.message === "INVALID_SUBMITTED_MARKS") {
      return jsonError(
        "One or more submitted marks are incomplete or invalid. Please review the marks before approval.",
        409
      );
    }

    if (error?.message === "NO_PENDING_MARKS") {
      return jsonError(
        "There are no pending submitted marks to approve.",
        409
      );
    }

    if (error?.message === "APPROVAL_CONFLICT") {
      return jsonError(
        "The marks changed during approval. Reload the register and try again.",
        409
      );
    }

    console.error("POST MARKS APPROVAL ERROR:", error);

    return jsonError(
      "Unable to approve examination marks.",
      500
    );
  }
}
