
import {
  and,
  eq,
  isNull,
  ne,
} from "drizzle-orm";

import { db } from "@/db";
import { teacherProfiles } from "@/db/schema";
import { user as authUser } from "@/db/auth-schema";
import { requirePermission } from "@/lib/auth/require-permission";

export const runtime = "nodejs";

const ALLOWED_EMPLOYMENT_STATUSES = [
  "active",
  "inactive",
  "on_leave",
  "resigned",
  "terminated",
];

const ALLOWED_GENDERS = ["male", "female", "other"];

function getString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function optionalString(value) {
  return getString(value) || null;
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

async function checkPermission(request, action) {
  const result = await requirePermission(
    request,
    "staff",
    action
  );

  if (result instanceof Response) return result;
  if (result?.response instanceof Response) return result.response;
  if (result?.error instanceof Response) return result.error;

  if (result?.authorized === false) {
    return result.response || Response.json(
      {
        success: false,
        message: "You do not have permission to perform this action.",
      },
      { status: 403 }
    );
  }

  if (result?.success === false) {
    return Response.json(
      {
        success: false,
        message: result.message || "Permission denied.",
      },
      { status: result.status || 403 }
    );
  }

  return null;
}

function validateProfile(body) {
  const errors = [];

  const name = getString(body.name);
  const email = getString(body.email).toLowerCase();
  const employeeId = getString(body.employeeId);
  const phone = getString(body.phone);
  const joiningDate = getString(body.joiningDate);
  const designation = getString(body.designation);

  if (!name || name.length < 2 || name.length > 150) {
    errors.push("Name must contain between 2 and 150 characters.");
  }

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 255
  ) {
    errors.push("Please provide a valid email address.");
  }

  if (!employeeId || employeeId.length > 50) {
    errors.push("Employee ID is required and cannot exceed 50 characters.");
  }

  if (!phone || phone.length > 30) {
    errors.push("Phone number is required and cannot exceed 30 characters.");
  }

  if (!isValidDate(joiningDate)) {
    errors.push("Please provide a valid joining date.");
  }

  if (!designation || designation.length > 100) {
    errors.push("Designation is required and cannot exceed 100 characters.");
  }

  const dateOfBirth = optionalString(body.dateOfBirth);
  const gender = optionalString(body.gender);
  const experienceYears =
    body.experienceYears === undefined ||
    body.experienceYears === null ||
    body.experienceYears === ""
      ? 0
      : Number(body.experienceYears);

  if (dateOfBirth && !isValidDate(dateOfBirth)) {
    errors.push("Please provide a valid date of birth.");
  }

  if (
    gender &&
    !ALLOWED_GENDERS.includes(gender.toLowerCase())
  ) {
    errors.push("Invalid gender value.");
  }

  if (
    !Number.isInteger(experienceYears) ||
    experienceYears < 0 ||
    experienceYears > 60
  ) {
    errors.push("Experience must be a whole number between 0 and 60.");
  }

  const optionalFields = [
    ["alternatePhone", 30],
    ["qualification", 180],
    ["specialization", 180],
    ["emergencyContactName", 150],
    ["emergencyContactPhone", 30],
  ];

  for (const [field, maximum] of optionalFields) {
    const value = getString(body[field]);

    if (value.length > maximum) {
      errors.push(`${field} cannot exceed ${maximum} characters.`);
    }
  }

  return {
    errors,
    data: {
      name,
      email,
      employeeId,
      phone,
      alternatePhone: optionalString(body.alternatePhone),
      gender: gender ? gender.toLowerCase() : null,
      dateOfBirth,
      joiningDate,
      designation,
      qualification: optionalString(body.qualification),
      specialization: optionalString(body.specialization),
      experienceYears,
      address: optionalString(body.address),
      emergencyContactName: optionalString(body.emergencyContactName),
      emergencyContactPhone: optionalString(body.emergencyContactPhone),
      notes: optionalString(body.notes),
    },
  };
}

async function getTeacher(id) {
  const [teacher] = await db
    .select({
      id: teacherProfiles.id,
      userId: teacherProfiles.userId,
      employeeId: teacherProfiles.employeeId,
      name: authUser.name,
      email: authUser.email,
      emailVerified: authUser.emailVerified,
      phone: teacherProfiles.phone,
      alternatePhone: teacherProfiles.alternatePhone,
      gender: teacherProfiles.gender,
      dateOfBirth: teacherProfiles.dateOfBirth,
      joiningDate: teacherProfiles.joiningDate,
      designation: teacherProfiles.designation,
      qualification: teacherProfiles.qualification,
      specialization: teacherProfiles.specialization,
      experienceYears: teacherProfiles.experienceYears,
      address: teacherProfiles.address,
      emergencyContactName: teacherProfiles.emergencyContactName,
      emergencyContactPhone: teacherProfiles.emergencyContactPhone,
      employmentStatus: teacherProfiles.employmentStatus,
      notes: teacherProfiles.notes,
      createdAt: teacherProfiles.createdAt,
      updatedAt: teacherProfiles.updatedAt,
    })
    .from(teacherProfiles)
    .innerJoin(
      authUser,
      eq(teacherProfiles.userId, authUser.id)
    )
    .where(
      and(
        eq(teacherProfiles.id, id),
        isNull(teacherProfiles.deletedAt),
        isNull(authUser.deletedAt)
      )
    )
    .limit(1);

  return teacher || null;
}

/**
 * GET /api/teachers/[id]
 * Retrieve an individual teacher profile.
 */
export async function GET(request, { params }) {
  try {
    const permissionResponse = await checkPermission(
      request,
      "read"
    );

    if (permissionResponse) return permissionResponse;

    const { id } = await params;

    if (!id) {
      return Response.json(
        { success: false, message: "Teacher ID is required." },
        { status: 400 }
      );
    }

    const teacher = await getTeacher(id);

    if (!teacher) {
      return Response.json(
        { success: false, message: "Teacher not found." },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      data: teacher,
    });
  } catch (error) {
    console.error("GET /api/teachers/[id] error:", error);

    return Response.json(
      { success: false, message: "Unable to load teacher profile." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/teachers/[id]
 * Update teacher personal and employment profile information.
 *
 * Employment status is intentionally handled by a separate API.
 */
export async function PATCH(request, { params }) {
  try {
    const permissionResponse = await checkPermission(
      request,
      "update"
    );

    if (permissionResponse) return permissionResponse;

    const { id } = await params;

    if (!id) {
      return Response.json(
        { success: false, message: "Teacher ID is required." },
        { status: 400 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { success: false, message: "Invalid request body." },
        { status: 400 }
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return Response.json(
        { success: false, message: "Invalid request body." },
        { status: 400 }
      );
    }

    const existingTeacher = await getTeacher(id);

    if (!existingTeacher) {
      return Response.json(
        { success: false, message: "Teacher not found." },
        { status: 404 }
      );
    }

    const validation = validateProfile(body);

    if (validation.errors.length > 0) {
      return Response.json(
        {
          success: false,
          message: validation.errors[0],
          errors: validation.errors,
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    // Prevent duplicate email addresses.
    const [existingEmail] = await db
      .select({ id: authUser.id })
      .from(authUser)
      .where(
        and(
          eq(authUser.email, data.email),
          ne(authUser.id, existingTeacher.userId)
        )
      )
      .limit(1);

    if (existingEmail) {
      return Response.json(
        {
          success: false,
          message: "This email address is already in use.",
        },
        { status: 409 }
      );
    }

    // Prevent duplicate employee IDs.
    const [existingEmployee] = await db
      .select({ id: teacherProfiles.id })
      .from(teacherProfiles)
      .where(
        and(
          eq(teacherProfiles.employeeId, data.employeeId),
          ne(teacherProfiles.id, id),
          isNull(teacherProfiles.deletedAt)
        )
      )
      .limit(1);

    if (existingEmployee) {
      return Response.json(
        {
          success: false,
          message: "This employee ID is already in use.",
        },
        { status: 409 }
      );
    }

    await db.transaction(async (tx) => {
      await tx
        .update(authUser)
        .set({
          name: data.name,
          email: data.email,
          ...(data.email !== existingTeacher.email
            ? { emailVerified: false }
            : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(authUser.id, existingTeacher.userId),
            isNull(authUser.deletedAt),
            eq(authUser.role, "teacher")
          )
        );

      await tx
        .update(teacherProfiles)
        .set({
          employeeId: data.employeeId,
          phone: data.phone,
          alternatePhone: data.alternatePhone,
          gender: data.gender,
          dateOfBirth: data.dateOfBirth,
          joiningDate: data.joiningDate,
          designation: data.designation,
          qualification: data.qualification,
          specialization: data.specialization,
          experienceYears: data.experienceYears,
          address: data.address,
          emergencyContactName: data.emergencyContactName,
          emergencyContactPhone: data.emergencyContactPhone,
          notes: data.notes,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(teacherProfiles.id, id),
            isNull(teacherProfiles.deletedAt)
          )
        );
    });

    const updatedTeacher = await getTeacher(id);

    if (!updatedTeacher) {
      return Response.json(
        { success: false, message: "Unable to retrieve updated teacher." },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      message: "Teacher profile updated successfully.",
      data: updatedTeacher,
    });
  } catch (error) {
    console.error("PATCH /api/teachers/[id] error:", error);

    if (error?.code === "23505") {
      return Response.json(
        {
          success: false,
          message: "The email or employee ID is already in use.",
        },
        { status: 409 }
      );
    }

    return Response.json(
      { success: false, message: "Unable to update teacher profile." },
      { status: 500 }
    );
  }
}
