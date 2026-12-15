
import {
  and,
  asc,
  count,
  eq,
  isNull,
} from "drizzle-orm";

import { db } from "@/db";

import {
  teacherProfiles,
  teacherAssignments,
  teacherSubjectAssignments,
  classSections,
  schoolClasses,
  subjects,
  studentEnrollments,
  students,
} from "@/db/schema";

import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

function errorResponse(message, status = 400) {
  return Response.json(
    {
      success: false,
      message,
    },
    { status }
  );
}

export async function GET(request) {
  const permission = await requirePermission(
    request,
    "academics",
    "read"
  );

  if (!permission.authorized) {
    return permission.response;
  }

  const currentUser = permission.user;

  // This endpoint is exclusively for teacher accounts.
  if (currentUser.role !== "teacher") {
    return errorResponse(
      "Only teachers can access their assigned classes.",
      403
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const requestedYear = searchParams.get("academicYear");

    // Confirm that the authenticated user has an active teacher profile.
    const [profile] = await db
      .select({
        userId: teacherProfiles.userId,
        employeeId: teacherProfiles.employeeId,
        designation: teacherProfiles.designation,
        employmentStatus: teacherProfiles.employmentStatus,
      })
      .from(teacherProfiles)
      .where(
        and(
          eq(teacherProfiles.userId, currentUser.id),
          eq(teacherProfiles.employmentStatus, "active"),
          isNull(teacherProfiles.deletedAt)
        )
      )
      .limit(1);

    if (!profile) {
      return errorResponse(
        "Your active teacher profile could not be found.",
        403
      );
    }

    // --------------------------------------------------
    // 1. Load active class assignments.
    // --------------------------------------------------

    const classAssignments = await db
      .select({
        classSectionId: classSections.id,
        className: schoolClasses.name,
        sectionName: classSections.name,
        academicYear: teacherAssignments.academicYear,
        assignedAt: teacherAssignments.assignedAt,
      })
      .from(teacherAssignments)
      .innerJoin(
        classSections,
        eq(
          teacherAssignments.classSectionId,
          classSections.id
        )
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          eq(teacherAssignments.teacherUserId, currentUser.id),
          eq(teacherAssignments.isActive, true),
          eq(classSections.isActive, true),
          eq(schoolClasses.isActive, true),
          ...(requestedYear
            ? [
                eq(
                  teacherAssignments.academicYear,
                  requestedYear
                ),
              ]
            : [])
        )
      )
      .orderBy(
        asc(teacherAssignments.academicYear),
        asc(schoolClasses.numericOrder),
        asc(classSections.name)
      );

    // --------------------------------------------------
    // 2. Load active subject assignments.
    // --------------------------------------------------

    const subjectAssignments = await db
      .select({
        classSectionId: classSections.id,
        className: schoolClasses.name,
        sectionName: classSections.name,
        academicYear: teacherSubjectAssignments.academicYear,
        subjectId: subjects.id,
        subjectName: subjects.name,
        subjectCode: subjects.code,
        subjectColor: subjects.color,
      })
      .from(teacherSubjectAssignments)
      .innerJoin(
        subjects,
        eq(teacherSubjectAssignments.subjectId, subjects.id)
      )
      .innerJoin(
        classSections,
        eq(
          teacherSubjectAssignments.classSectionId,
          classSections.id
        )
      )
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          eq(
            teacherSubjectAssignments.teacherUserId,
            currentUser.id
          ),
          eq(teacherSubjectAssignments.isActive, true),
          eq(subjects.isActive, true),
          eq(classSections.isActive, true),
          eq(schoolClasses.isActive, true),
          ...(requestedYear
            ? [
                eq(
                  teacherSubjectAssignments.academicYear,
                  requestedYear
                ),
              ]
            : [])
        )
      )
      .orderBy(
        asc(teacherSubjectAssignments.academicYear),
        asc(schoolClasses.numericOrder),
        asc(subjects.name)
      );

    // --------------------------------------------------
    // 3. Combine both assignment types by section/year.
    // --------------------------------------------------

    const classMap = new Map();

    function getClassKey(classSectionId, academicYear) {
      return `${classSectionId}:${academicYear}`;
    }

    for (const assignment of classAssignments) {
      const key = getClassKey(
        assignment.classSectionId,
        assignment.academicYear
      );

      classMap.set(key, {
        classSectionId: assignment.classSectionId,
        className: assignment.className,
        sectionName: assignment.sectionName,
        academicYear: assignment.academicYear,
        isClassTeacher: true,
        subjects: [],
        studentCount: 0,
      });
    }

    for (const assignment of subjectAssignments) {
      const key = getClassKey(
        assignment.classSectionId,
        assignment.academicYear
      );

      if (!classMap.has(key)) {
        classMap.set(key, {
          classSectionId: assignment.classSectionId,
          className: assignment.className,
          sectionName: assignment.sectionName,
          academicYear: assignment.academicYear,
          isClassTeacher: false,
          subjects: [],
          studentCount: 0,
        });
      }

      const classItem = classMap.get(key);

      classItem.subjects.push({
        id: assignment.subjectId,
        name: assignment.subjectName,
        code: assignment.subjectCode,
        color: assignment.subjectColor,
      });
    }

    // --------------------------------------------------
    // 4. Count active students by section and year.
    // --------------------------------------------------

    const studentCounts = await db
      .select({
        classSectionId: studentEnrollments.classSectionId,
        academicYear: studentEnrollments.academicYear,
        studentCount: count(studentEnrollments.id),
      })
      .from(studentEnrollments)
      .innerJoin(
        students,
        eq(studentEnrollments.studentId, students.id)
      )
      .where(
        and(
          eq(studentEnrollments.isActive, true),
          eq(students.status, "active"),
          isNull(students.deletedAt),
          ...(requestedYear
            ? [
                eq(
                  studentEnrollments.academicYear,
                  requestedYear
                ),
              ]
            : [])
        )
      )
      .groupBy(
        studentEnrollments.classSectionId,
        studentEnrollments.academicYear
      );

    const countMap = new Map();

    for (const item of studentCounts) {
      countMap.set(
        getClassKey(item.classSectionId, item.academicYear),
        item.studentCount
      );
    }

    // --------------------------------------------------
    // 5. Attach student counts and prepare response.
    // --------------------------------------------------

    const classes = Array.from(classMap.values()).map(
      (classItem) => ({
        ...classItem,
        studentCount:
          countMap.get(
            getClassKey(
              classItem.classSectionId,
              classItem.academicYear
            )
          ) || 0,
      })
    );

    classes.sort((a, b) => {
      const yearCompare = String(b.academicYear).localeCompare(
        String(a.academicYear)
      );

      if (yearCompare !== 0) return yearCompare;

      return (
        a.className.localeCompare(b.className) ||
        a.sectionName.localeCompare(b.sectionName)
      );
    });

    return Response.json({
      success: true,
      data: {
        teacher: {
          id: currentUser.id,
          name: currentUser.name,
          email: currentUser.email,
          employeeId: profile.employeeId,
          designation: profile.designation,
        },
        classes,
        totalClasses: classes.length,
        totalStudents: classes.reduce(
          (total, item) => total + item.studentCount,
          0
        ),
      },
    });
  } catch (error) {
    console.error("GET MY CLASSES ERROR:", error);

    return errorResponse(
      "Unable to load your assigned classes.",
      500
    );
  }
}
