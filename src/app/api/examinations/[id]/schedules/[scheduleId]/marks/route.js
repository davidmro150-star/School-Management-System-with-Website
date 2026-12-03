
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
  students,
  studentEnrollments,
  classSections,
  schoolClasses,
  subjects,
  teacherSubjectAssignments,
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

async function getRouteIds(params) {
  const resolved = await params;

  return {
    examinationId: resolved?.id,
    scheduleId: resolved?.scheduleId,
  };
}

function canAccessMarks(role) {
  return ["superAdmin", "principal", "teacher"].includes(role);
}

function isLockedExamination(status) {
  return ["completed", "published", "archived"].includes(
    String(status || "").toLowerCase()
  );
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
      subjectId: examSchedules.subjectId,
      teacherSubjectAssignmentId:
        examSchedules.teacherSubjectAssignmentId,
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

async function verifyTeacherAssignment(record, user) {
  if (user.role !== "teacher") {
    return true;
  }

  if (!record.teacherSubjectAssignmentId) {
    return false;
  }

  const [assignment] = await db
    .select({
      id: teacherSubjectAssignments.id,
    })
    .from(teacherSubjectAssignments)
    .where(
      and(
        eq(
          teacherSubjectAssignments.id,
          record.teacherSubjectAssignmentId
        ),
        eq(
          teacherSubjectAssignments.teacherUserId,
          user.id
        ),
        eq(teacherSubjectAssignments.isActive, true),
        eq(
          teacherSubjectAssignments.academicYear,
          record.academicYear
        ),
        eq(
          teacherSubjectAssignments.classSectionId,
          record.classSectionId
        ),
        eq(
          teacherSubjectAssignments.subjectId,
          record.subjectId
        )
      )
    )
    .limit(1);

  return Boolean(assignment);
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
      studentStatus: students.status,
      rollNumber: studentEnrollments.rollNumber,
      academicYear: studentEnrollments.academicYear,
    })
    .from(studentEnrollments)
    .innerJoin(
      students,
      eq(studentEnrollments.studentId, students.id)
    )
    .where(
      and(
        eq(
          studentEnrollments.classSectionId,
          classSectionId
        ),
        eq(
          studentEnrollments.academicYear,
          academicYear
        ),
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

// =====================================================
// GET: LOAD MARKS ENTRY REGISTER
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

    if (!canAccessMarks(user.role)) {
      return jsonError(
        "You do not have permission to access marks entry.",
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

    const canAccessSchedule =
      await verifyTeacherAssignment(record, user);

    if (!canAccessSchedule) {
      return jsonError(
        "You can only access marks for your assigned subject and class.",
        403
      );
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
            studentEnrollmentId:
              examMarks.studentEnrollmentId,
            componentMarks: examMarks.componentMarks,
            totalMarks: examMarks.totalMarks,
            status: examMarks.status,
            remarks: examMarks.remarks,
            submittedAt: examMarks.submittedAt,
            approvedAt: examMarks.approvedAt,
          })
          .from(examMarks)
          .where(
            eq(examMarks.examScheduleId, scheduleId)
          ),
      ]);

    const marksMap = new Map(
      existingMarks.map((item) => [
        item.studentEnrollmentId,
        item,
      ])
    );

    const studentsWithMarks = studentsList.map((student) => {
      const existing = marksMap.get(student.enrollmentId);

      return {
        ...student,
        marks: existing?.componentMarks || {},
        totalMarks: existing?.totalMarks ?? null,
        marksStatus: existing?.status || "draft",
        remarks: existing?.remarks || "",
        marksRecordId: existing?.id || null,
        submittedAt: existing?.submittedAt || null,
        approvedAt: existing?.approvedAt || null,
      };
    });

    const activeRosterStatuses = studentsWithMarks.map(
      (student) => student.marksStatus
    );

    const submittedCount = activeRosterStatuses.filter(
      (status) => status === "submitted"
    ).length;

    const approvedCount = activeRosterStatuses.filter(
      (status) => status === "approved"
    ).length;

    const draftCount = activeRosterStatuses.filter(
      (status) => status === "draft"
    ).length;

    const notEnteredCount = studentsWithMarks.filter(
      (student) => !marksMap.has(student.enrollmentId)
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
          id: record.subjectId,
          name: record.subjectName,
          code: record.subjectCode,
        },

        components,
        students: studentsWithMarks,

        summary: {
          totalStudents: studentsList.length,
          totalComponents: components.length,
          draft: draftCount,
          submitted: submittedCount,
          approved: approvedCount,
          notEntered: notEnteredCount,
        },

        canEdit:
          !isLockedExamination(record.examinationStatus) &&
          record.scheduleStatus !== "cancelled",
      },
    });
  } catch (error) {
    console.error("GET EXAMINATION MARKS ERROR:", error);

    return jsonError(
      "Unable to load the marks entry register.",
      500
    );
  }
}

// =====================================================
// PUT: SAVE OR SUBMIT MARKS
// =====================================================

export async function PUT(request, { params }) {
  try {
    const permission = await requirePermission(
      request,
      "results",
      "update"
    );

    if (!permission.authorized) {
      return permission.response;
    }

    const user = permission.user;

    if (!canAccessMarks(user.role)) {
      return jsonError(
        "You do not have permission to update marks.",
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

    const canAccessSchedule =
      await verifyTeacherAssignment(record, user);

    if (!canAccessSchedule) {
      return jsonError(
        "You can only update marks for your assigned subject and class.",
        403
      );
    }

    if (isLockedExamination(record.examinationStatus)) {
      return jsonError(
        "Marks cannot be changed because this examination is locked.",
        409
      );
    }

    if (record.scheduleStatus === "cancelled") {
      return jsonError(
        "Marks cannot be entered for a cancelled schedule.",
        409
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.");
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonError("Invalid request body.");
    }

    const action = String(body.action || "save").trim();

    if (!["save", "submit"].includes(action)) {
      return jsonError("Invalid marks action.");
    }

    if (!Array.isArray(body.marks) || body.marks.length === 0) {
      return jsonError("No student marks were provided.");
    }

    const components = await getActiveComponents(scheduleId);

    if (components.length === 0) {
      return jsonError(
        "Configure the subject mark components before entering marks.",
        409
      );
    }

    const componentMap = new Map(
      components.map((component) => [
        component.id,
        component,
      ])
    );

    const studentsList = await getActiveStudents(
      record.classSectionId,
      record.academicYear
    );

    if (studentsList.length === 0) {
      return jsonError(
        "There are no active students in this examination class section.",
        409
      );
    }

    const enrollmentIds = new Set(
      studentsList.map((student) => student.enrollmentId)
    );

    const submittedEnrollmentIds = new Set();
    const normalizedMarks = [];

    for (const item of body.marks) {
      const enrollmentId = String(
        item?.studentEnrollmentId || ""
      ).trim();

      if (!UUID_REGEX.test(enrollmentId)) {
        return jsonError("Invalid student enrollment ID.");
      }

      if (!enrollmentIds.has(enrollmentId)) {
        return jsonError(
          "One or more students do not belong to this examination class section."
        );
      }

      if (submittedEnrollmentIds.has(enrollmentId)) {
        return jsonError(
          "Duplicate student records were provided."
        );
      }

      submittedEnrollmentIds.add(enrollmentId);

      const suppliedMarks = item.componentMarks;

      if (
        !suppliedMarks ||
        typeof suppliedMarks !== "object" ||
        Array.isArray(suppliedMarks)
      ) {
        return jsonError(
          "Invalid component marks for one or more students."
        );
      }

      const normalizedComponentMarks = {};
      let totalMarks = 0;
      let enteredComponentCount = 0;

      for (const [componentId, rawValue] of Object.entries(
        suppliedMarks
      )) {
        if (!componentMap.has(componentId)) {
          return jsonError(
            "An invalid or inactive mark component was provided."
          );
        }

        const isBlank =
          rawValue === null ||
          rawValue === undefined ||
          (typeof rawValue === "string" &&
            rawValue.trim() === "");

        if (isBlank) {
          continue;
        }

        if (
          typeof rawValue !== "number" &&
          typeof rawValue !== "string"
        ) {
          return jsonError(
            "Marks must be valid whole numbers."
          );
        }

        const value = Number(rawValue);
        const component = componentMap.get(componentId);

        if (
          !Number.isSafeInteger(value) ||
          value < 0 ||
          value > Number(component.fullMarks)
        ) {
          return jsonError(
            `Marks for ${component.name} must be a whole number between 0 and ${component.fullMarks}.`
          );
        }

        normalizedComponentMarks[componentId] = value;
        totalMarks += value;
        enteredComponentCount += 1;
      }

      if (action === "submit") {
        for (const component of components) {
          if (
            !Object.prototype.hasOwnProperty.call(
              normalizedComponentMarks,
              component.id
            )
          ) {
            return jsonError(
              `Complete all components for every student before submitting. Missing: ${component.name}.`
            );
          }
        }
      }

      if (
        item.remarks !== undefined &&
        item.remarks !== null &&
        typeof item.remarks !== "string"
      ) {
        return jsonError("Invalid student remarks.");
      }

      const remarks = String(item.remarks || "").trim();

      if (remarks.length > 2000) {
        return jsonError(
          "Student remarks cannot exceed 2,000 characters."
        );
      }

      normalizedMarks.push({
        studentEnrollmentId: enrollmentId,
        componentMarks: normalizedComponentMarks,
        totalMarks:
          enteredComponentCount > 0 ? totalMarks : null,
        remarks: remarks || null,
      });
    }

    const now = new Date();

    const result = await db.transaction(async (tx) => {
      // Lock all existing records for this schedule.
      const existingRows = await tx
        .select({
          id: examMarks.id,
          studentEnrollmentId:
            examMarks.studentEnrollmentId,
          status: examMarks.status,
          approvedAt: examMarks.approvedAt,
        })
        .from(examMarks)
        .where(
          eq(examMarks.examScheduleId, scheduleId)
        )
        .for("update");

      const existingMap = new Map(
        existingRows.map((item) => [
          item.studentEnrollmentId,
          item,
        ])
      );

      // Never overwrite submitted or approved records.
      for (const item of normalizedMarks) {
        const existing = existingMap.get(
          item.studentEnrollmentId
        );

        if (
          existing?.status === "submitted" ||
          existing?.status === "approved" ||
          existing?.approvedAt
        ) {
          throw new Error(
            "SUBMITTED_OR_APPROVED_MARKS_LOCKED"
          );
        }
      }

      // Submission must cover every active student.
      // Already submitted or approved students count as complete.
      if (action === "submit") {
        for (const student of studentsList) {
          const enrollmentId = student.enrollmentId;

          const includedInRequest =
            submittedEnrollmentIds.has(enrollmentId);

          const existing = existingMap.get(enrollmentId);

          const alreadyLocked =
            existing?.status === "submitted" ||
            existing?.status === "approved" ||
            Boolean(existing?.approvedAt);

          if (!includedInRequest && !alreadyLocked) {
            throw new Error(
              "INCOMPLETE_CLASS_REGISTER"
            );
          }
        }
      }

      const savedRecords = [];

      for (const item of normalizedMarks) {
        const existing = existingMap.get(
          item.studentEnrollmentId
        );

        const values = {
          examScheduleId: scheduleId,
          studentEnrollmentId: item.studentEnrollmentId,
          componentMarks: item.componentMarks,
          totalMarks: item.totalMarks,
          status: action === "submit" ? "submitted" : "draft",
          remarks: item.remarks,
          enteredByUserId: user.id,
          submittedAt:
            action === "submit" ? now : null,
          updatedAt: now,
        };

        if (existing) {
          const [updated] = await tx
            .update(examMarks)
            .set(values)
            .where(eq(examMarks.id, existing.id))
            .returning({
              id: examMarks.id,
              studentEnrollmentId:
                examMarks.studentEnrollmentId,
              totalMarks: examMarks.totalMarks,
              status: examMarks.status,
              updatedAt: examMarks.updatedAt,
            });

          savedRecords.push(updated);
        } else {
          const [created] = await tx
            .insert(examMarks)
            .values(values)
            .returning({
              id: examMarks.id,
              studentEnrollmentId:
                examMarks.studentEnrollmentId,
              totalMarks: examMarks.totalMarks,
              status: examMarks.status,
              updatedAt: examMarks.updatedAt,
            });

          savedRecords.push(created);
        }
      }

      return savedRecords;
    });

    return Response.json({
      success: true,
      message:
        action === "submit"
          ? "Marks submitted successfully."
          : "Marks saved successfully.",
      data: {
        savedCount: result.length,
        status: action === "submit" ? "submitted" : "draft",
        records: result,
      },
    });
  } catch (error) {
    if (
      error?.message === "SUBMITTED_OR_APPROVED_MARKS_LOCKED"
    ) {
      return jsonError(
        "Some marks have already been submitted or approved. They cannot be edited.",
        409
      );
    }

    if (error?.message === "INCOMPLETE_CLASS_REGISTER") {
      return jsonError(
        "The class register is incomplete. Save marks for every student before submitting the register.",
        409
      );
    }

    console.error("PUT EXAMINATION MARKS ERROR:", error);

    return jsonError(
      "Unable to save examination marks.",
      500
    );
  }
}
