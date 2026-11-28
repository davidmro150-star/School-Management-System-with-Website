
import { and, asc, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import {
  teacherProfiles,
  classSections,
  schoolClasses,
} from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

export async function GET(request) {
  const permission = await requirePermission(
    request,
    "academics",
    "read"
  );

  if (!permission.authorized) {
    return permission.response;
  }

  if (!["superAdmin", "principal"].includes(permission.user.role)) {
    return Response.json(
      {
        success: false,
        message: "You do not have permission to access assignment options.",
      },
      { status: 403 }
    );
  }

  try {
    const teachers = await db
      .select({
        userId: teacherProfiles.userId,
        employeeId: teacherProfiles.employeeId,
        name: authUser.name,
        email: authUser.email,
        designation: teacherProfiles.designation,
      })
      .from(teacherProfiles)
      .innerJoin(
        authUser,
        eq(teacherProfiles.userId, authUser.id)
      )
      .where(
        and(
          isNull(teacherProfiles.deletedAt),
          isNull(authUser.deletedAt),
          eq(authUser.role, "teacher"),
          eq(teacherProfiles.employmentStatus, "active")
        )
      )
      .orderBy(asc(authUser.name));

    const sections = await db
      .select({
        id: classSections.id,
        name: classSections.name,
        capacity: classSections.capacity,
        classId: schoolClasses.id,
        className: schoolClasses.name,
        numericOrder: schoolClasses.numericOrder,
      })
      .from(classSections)
      .innerJoin(
        schoolClasses,
        eq(classSections.classId, schoolClasses.id)
      )
      .where(
        and(
          eq(classSections.isActive, true),
          eq(schoolClasses.isActive, true)
        )
      )
      .orderBy(
        asc(schoolClasses.numericOrder),
        asc(classSections.name)
      );

    return Response.json({
      success: true,
      data: {
        teachers,
        sections,
      },
    });
  } catch (error) {
    console.error("GET teacher assignment options error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to load assignment options.",
      },
      { status: 500 }
    );
  }
}
