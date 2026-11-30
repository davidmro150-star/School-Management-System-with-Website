import { user } from "./auth-schema.js";
import { sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  timestamp,
  index,
  uniqueIndex,
  boolean,
  integer,
  jsonb,
  date,
  numeric,
} from "drizzle-orm/pg-core";

// =====================================================
// EXAMINATION ENUMS
// =====================================================

export const examinationStatusEnum = pgEnum(
  "examination_status",
  [
    "draft",
    "scheduled",
    "ongoing",
    "completed",
    "published",
    "archived",
  ]
);

export const examMarksStatusEnum = pgEnum(
  "exam_marks_status",
  ["draft", "submitted", "approved"]
);

export const examScheduleStatusEnum = pgEnum(
  "exam_schedule_status",
  ["scheduled", "completed", "cancelled"]
);

export const examResultStatusEnum = pgEnum(
  "exam_result_status",
  ["pass", "fail", "incomplete"]
);

// =====================================================
// ENUMS
// =====================================================

export const pageStatusEnum = pgEnum("website_page_status", [
  "draft",
  "published",
  "archived",
]);

export const noticeStatusEnum = pgEnum("notice_status", [
  "draft",
  "published",
  "archived",
]);

export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "published",
  "cancelled",
  "archived",
]);

export const mediaVisibilityEnum = pgEnum("media_visibility", [
  "public",
  "private",
]);

export const galleryAlbumStatusEnum = pgEnum(
  "gallery_album_status",
  ["draft", "published", "archived"]
);

// =====================================================
// ATTENDANCE ENUMS
// =====================================================

export const studentStatusEnum = pgEnum("student_status", [
  "active",
  "inactive",
  "graduated",
]);

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "present",
  "absent",
  "late",
  "excused",
]);

export const attendanceSessionStatusEnum = pgEnum(
  "attendance_session_status",
  ["draft", "submitted"]
);

// =====================================================
// 1. WEBSITE PAGES
// =====================================================

export const websitePages = pgTable(
  "website_pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    title: varchar("title", { length: 180 }).notNull(),

    slug: varchar("slug", { length: 200 }).notNull(),

    excerpt: text("excerpt"),

    content: text("content").notNull().default(""),

    featuredImageUrl: text("featured_image_url"),

    status: pageStatusEnum("status").notNull().default("draft"),

    metaTitle: varchar("meta_title", { length: 180 }),

    metaDescription: varchar("meta_description", {
      length: 320,
    }),

    publishedAt: timestamp("published_at", {
      withTimezone: true,
    }),

    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    slugUnique: uniqueIndex("website_pages_slug_unique").on(
      table.slug
    ),

    statusIndex: index("website_pages_status_idx").on(
      table.status
    ),
  })
);

// =====================================================
// 2. MEDIA ASSETS
// =====================================================

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    bucket: mediaVisibilityEnum("bucket").notNull(),

    objectKey: varchar("object_key", {
      length: 500,
    }).notNull(),

    originalName: varchar("original_name", {
      length: 255,
    }).notNull(),

    mimeType: varchar("mime_type", {
      length: 127,
    }).notNull(),

    sizeBytes: integer("size_bytes").notNull(),

    altText: text("alt_text"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
    }),
  },
  (table) => ({
    objectKeyUnique: uniqueIndex(
      "media_assets_bucket_object_key_unique"
    ).on(table.bucket, table.objectKey),

    visibilityIndex: index(
      "media_assets_visibility_idx"
    ).on(table.bucket),
  })
);

// =====================================================
// 3. WEBSITE NOTICES
// =====================================================

export const websiteNotices = pgTable(
  "website_notices",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    title: varchar("title", { length: 180 }).notNull(),

    slug: varchar("slug", { length: 200 }).notNull(),

    summary: text("summary"),

    content: text("content").notNull().default(""),

    category: varchar("category", {
      length: 80,
    })
      .notNull()
      .default("general"),

    attachmentUrl: text("attachment_url"),

    isPinned: boolean("is_pinned").notNull().default(false),

    status: noticeStatusEnum("status")
      .notNull()
      .default("draft"),

    publishedAt: timestamp("published_at", {
      withTimezone: true,
    }),

    expiresAt: timestamp("expires_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
    }),
  },
  (table) => ({
    slugUnique: uniqueIndex("website_notices_slug_unique").on(
      table.slug
    ),

    statusIndex: index("website_notices_status_idx").on(
      table.status
    ),

    publishedIndex: index(
      "website_notices_published_at_idx"
    ).on(table.publishedAt),
  })
);

// =====================================================
// 4. WEBSITE EVENTS
// =====================================================

export const websiteEvents = pgTable(
  "website_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    title: varchar("title", { length: 180 }).notNull(),

    slug: varchar("slug", { length: 200 }).notNull(),

    summary: text("summary"),

    description: text("description").notNull().default(""),

    category: varchar("category", {
      length: 80,
    })
      .notNull()
      .default("school"),

    location: varchar("location", {
      length: 255,
    }),

    startAt: timestamp("start_at", {
      withTimezone: true,
    }).notNull(),

    endAt: timestamp("end_at", {
      withTimezone: true,
    }),

    coverImageUrl: text("cover_image_url"),

    status: eventStatusEnum("status")
      .notNull()
      .default("draft"),

    publishedAt: timestamp("published_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
    }),
  },
  (table) => ({
    slugUnique: uniqueIndex("website_events_slug_unique").on(
      table.slug
    ),

    statusIndex: index("website_events_status_idx").on(
      table.status
    ),

    startDateIndex: index("website_events_start_at_idx").on(
      table.startAt
    ),
  })
);

// =====================================================
// 5. GALLERY ALBUMS
// =====================================================

export const galleryAlbums = pgTable(
  "gallery_albums",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    title: varchar("title", { length: 180 }).notNull(),

    slug: varchar("slug", { length: 200 }).notNull(),

    description: text("description"),

    status: galleryAlbumStatusEnum("status")
      .notNull()
      .default("draft"),

    sortOrder: integer("sort_order").notNull().default(0),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
    }),
  },
  (table) => ({
    slugUnique: uniqueIndex("gallery_albums_slug_unique").on(
      table.slug
    ),

    statusIndex: index("gallery_albums_status_idx").on(
      table.status
    ),
  })
);

// =====================================================
// 6. GALLERY ITEMS
// =====================================================

export const galleryItems = pgTable(
  "gallery_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    albumId: uuid("album_id")
      .notNull()
      .references(() => galleryAlbums.id, {
        onDelete: "cascade",
      }),

    mediaAssetId: uuid("media_asset_id")
      .notNull()
      .references(() => mediaAssets.id, {
        onDelete: "restrict",
      }),

    caption: varchar("caption", {
      length: 255,
    }),

    altText: text("alt_text"),

    sortOrder: integer("sort_order").notNull().default(0),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    albumIndex: index("gallery_items_album_idx").on(
      table.albumId
    ),

    uniqueMedia: uniqueIndex(
      "gallery_items_album_media_unique"
    ).on(table.albumId, table.mediaAssetId),
  })
);

// =====================================================
// 7. WEBSITE NAVIGATION
// =====================================================

export const navigationItems = pgTable(
  "navigation_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    menuKey: varchar("menu_key", {
      length: 60,
    })
      .notNull()
      .default("main"),

    label: varchar("label", {
      length: 120,
    }).notNull(),

    href: varchar("href", {
      length: 500,
    }).notNull(),

    parentId: uuid("parent_id"),

    sortOrder: integer("sort_order").notNull().default(0),

    isVisible: boolean("is_visible").notNull().default(true),

    openInNewTab: boolean("open_in_new_tab")
      .notNull()
      .default(false),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    menuIndex: index("navigation_items_menu_idx").on(
      table.menuKey,
      table.sortOrder
    ),

    parentIndex: index("navigation_items_parent_idx").on(
      table.parentId
    ),
  })
);

// =====================================================
// 8. WEBSITE SETTINGS
// =====================================================

export const siteSettings = pgTable(
  "site_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    key: varchar("key", {
      length: 100,
    })
      .notNull()
      .unique(),

    value: jsonb("value").notNull(),

    description: text("description"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  }
);

// =====================================================
// 9. WEBSITE CONTENT REVISIONS
// =====================================================

export const contentRevisions = pgTable(
  "content_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    pageId: uuid("page_id")
      .notNull()
      .references(() => websitePages.id, {
        onDelete: "cascade",
      }),

    revisionNumber: integer("revision_number").notNull(),

    title: varchar("title", {
      length: 180,
    }).notNull(),

    excerpt: text("excerpt"),

    content: text("content").notNull(),

    metaTitle: varchar("meta_title", {
      length: 180,
    }),

    metaDescription: varchar("meta_description", {
      length: 320,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    pageIndex: index("content_revisions_page_idx").on(
      table.pageId
    ),

    revisionUnique: uniqueIndex(
      "content_revisions_page_revision_unique"
    ).on(table.pageId, table.revisionNumber),
  })
);

// =====================================================
// 10. SCHOOL CLASSES
// =====================================================

export const schoolClasses = pgTable(
  "school_classes",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    name: varchar("name", { length: 100 }).notNull(),

    numericOrder: integer("numeric_order").notNull().default(0),

    isActive: boolean("is_active").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    nameUnique: uniqueIndex("school_classes_name_unique").on(
      table.name
    ),
  })
);

// =====================================================
// 11. CLASS SECTIONS
// =====================================================

export const classSections = pgTable(
  "class_sections",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    classId: uuid("class_id")
      .notNull()
      .references(() => schoolClasses.id, {
        onDelete: "restrict",
      }),

    name: varchar("name", { length: 50 }).notNull(),

    capacity: integer("capacity").notNull().default(50),

    isActive: boolean("is_active").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    classSectionUnique: uniqueIndex(
      "class_sections_class_name_unique"
    ).on(table.classId, table.name),

    classIndex: index("class_sections_class_idx").on(
      table.classId
    ),
  })
);

// =====================================================
// 12. STUDENTS
// =====================================================

export const students = pgTable(
  "students",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    admissionNumber: varchar("admission_number", {
      length: 50,
    })
      .notNull()
      .unique(),

    firstName: varchar("first_name", {
      length: 100,
    }).notNull(),

    lastName: varchar("last_name", {
      length: 100,
    }),

    email: varchar("email", { length: 255 }),

    phone: varchar("phone", { length: 30 }),

    dateOfBirth: date("date_of_birth"),

    gender: varchar("gender", { length: 20 }),

    bloodGroup: varchar("blood_group", { length: 5 }),

    religion: varchar("religion", { length: 50 }),

    photoUrl: text("photo_url"),

    previousSchool: varchar("previous_school", {
      length: 200,
    }),

    previousClass: varchar("previous_class", {
      length: 50,
    }),

    admissionDate: date("admission_date"),

    status: studentStatusEnum("status")
      .notNull()
      .default("active"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
    }),
  },
  (table) => ({
    statusIndex: index("students_status_idx").on(
      table.status
    ),

    nameIndex: index("students_name_idx").on(
      table.firstName,
      table.lastName
    ),
  })
);

// =====================================================
// 13. STUDENT CLASS ENROLLMENTS
// =====================================================

export const studentEnrollments = pgTable(
  "student_enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, {
        onDelete: "restrict",
      }),

    classSectionId: uuid("class_section_id")
      .notNull()
      .references(() => classSections.id, {
        onDelete: "restrict",
      }),

    academicYear: varchar("academic_year", {
      length: 20,
    }).notNull(),

    rollNumber: varchar("roll_number", {
      length: 30,
    }),

     isActive: boolean("is_active").notNull().default(true),

    // Archive metadata. Normal transfer/promotion history stays unarchived.
    archivedAt: timestamp("archived_at", {
      withTimezone: true,
    }),

    archivedByUserId: varchar("archived_by_user_id", {
      length: 255,
    }),

    archiveReason: varchar("archive_reason", {
      length: 500,
    }),

    enrolledAt: timestamp("enrolled_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
(table) => ({
  // Only one active enrollment per student per academic year.
  // Inactive records remain available as historical records.
  studentYearUnique: uniqueIndex(
    "student_enrollments_student_year_unique"
  )
    .on(table.studentId, table.academicYear)
    .where(sql`${table.isActive} = true`),

  // Prevent duplicate active roll numbers within a section and year.
  activeRollUnique: uniqueIndex(
    "student_enrollments_active_roll_unique"
  )
    .on(
      table.classSectionId,
      table.academicYear,
      table.rollNumber
    )
    .where(
      sql`${table.isActive} = true AND ${table.rollNumber} IS NOT NULL`
    ),

  sectionIndex: index(
    "student_enrollments_section_idx"
  ).on(table.classSectionId, table.isActive),

  academicYearIndex: index(
    "student_enrollments_year_idx"
  ).on(table.academicYear),
})
);

// =====================================================
// STUDENT GUARDIANS
// =====================================================

export const studentGuardians = pgTable(
  "student_guardians",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    studentId: uuid("student_id")
      .notNull()
      .unique()
      .references(() => students.id, {
        onDelete: "cascade",
      }),

    fatherName: varchar("father_name", { length: 150 }),

    fatherPhone: varchar("father_phone", { length: 30 }),

    fatherOccupation: varchar("father_occupation", {
      length: 100,
    }),

    motherName: varchar("mother_name", { length: 150 }),

    motherPhone: varchar("mother_phone", { length: 30 }),

    motherOccupation: varchar("mother_occupation", {
      length: 100,
    }),

    guardianName: varchar("guardian_name", { length: 150 }),

    guardianRelationship: varchar("guardian_relationship", {
      length: 50,
    }),

    guardianPhone: varchar("guardian_phone", { length: 30 }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  }
);

// =====================================================
// STUDENT ADDRESSES
// =====================================================

export const studentAddresses = pgTable(
  "student_addresses",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    studentId: uuid("student_id")
      .notNull()
      .unique()
      .references(() => students.id, {
        onDelete: "cascade",
      }),

    village: varchar("village", { length: 150 }),

    postOffice: varchar("post_office", { length: 150 }),

    postalCode: varchar("postal_code", { length: 20 }),

    unionName: varchar("union_name", { length: 150 }),

    upazila: varchar("upazila", { length: 150 }),

    district: varchar("district", { length: 150 }),

    presentAddress: text("present_address"),

    permanentAddress: text("permanent_address"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  }
);

// =====================================================
// STUDENT EMERGENCY CONTACTS
// =====================================================

export const studentEmergencyContacts = pgTable(
  "student_emergency_contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, {
        onDelete: "cascade",
      }),

    contactName: varchar("contact_name", {
      length: 150,
    }).notNull(),

    relationship: varchar("relationship", {
      length: 50,
    }),

    phone: varchar("phone", { length: 30 }).notNull(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    studentIndex: index(
      "student_emergency_contacts_student_idx"
    ).on(table.studentId),
  })
);

// =====================================================
// 14. ATTENDANCE SESSIONS
// =====================================================

export const attendanceSessions = pgTable(
  "attendance_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    classSectionId: uuid("class_section_id")
      .notNull()
      .references(() => classSections.id, {
        onDelete: "restrict",
      }),

    sessionDate: date("session_date").notNull(),

    academicYear: varchar("academic_year", {
      length: 20,
    }).notNull(),

    status: attendanceSessionStatusEnum("status")
      .notNull()
      .default("draft"),

    // Better Auth user ID of the teacher or administrator.
    // Authorization will be checked on the server.
    markedByUserId: varchar("marked_by_user_id", {
      length: 255,
    }),

    submittedAt: timestamp("submitted_at", {
      withTimezone: true,
    }),

    notes: text("notes"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    classDateUnique: uniqueIndex(
      "attendance_sessions_class_date_unique"
    ).on(table.classSectionId, table.sessionDate),

    dateIndex: index("attendance_sessions_date_idx").on(
      table.sessionDate
    ),

    statusIndex: index("attendance_sessions_status_idx").on(
      table.status
    ),
  })
);

// =====================================================
// 15. ATTENDANCE RECORDS
// =====================================================

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    sessionId: uuid("session_id")
      .notNull()
      .references(() => attendanceSessions.id, {
        onDelete: "cascade",
      }),

    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, {
        onDelete: "restrict",
      }),

    status: attendanceStatusEnum("status").notNull(),

    remarks: varchar("remarks", {
      length: 500,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    sessionStudentUnique: uniqueIndex(
      "attendance_records_session_student_unique"
    ).on(table.sessionId, table.studentId),

    sessionIndex: index(
      "attendance_records_session_idx"
    ).on(table.sessionId),

    studentIndex: index(
      "attendance_records_student_idx"
    ).on(table.studentId),

    statusIndex: index(
      "attendance_records_status_idx"
    ).on(table.status),
  })
);

// =====================================================
// 16. TEACHER CLASS ASSIGNMENTS
// =====================================================

export const teacherAssignments = pgTable(
  "teacher_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    // Better Auth user ID of the assigned teacher.
    teacherUserId: varchar("teacher_user_id", {
      length: 255,
    }).notNull(),

    classSectionId: uuid("class_section_id")
      .notNull()
      .references(() => classSections.id, {
        onDelete: "restrict",
      }),

    academicYear: varchar("academic_year", {
      length: 20,
    }).notNull(),

    isActive: boolean("is_active").notNull().default(true),

    assignedAt: timestamp("assigned_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    teacherSectionYearUnique: uniqueIndex(
      "teacher_assignments_teacher_section_year_unique"
    ).on(
      table.teacherUserId,
      table.classSectionId,
      table.academicYear
    ),

    teacherIndex: index(
      "teacher_assignments_teacher_idx"
    ).on(table.teacherUserId, table.isActive),

    sectionIndex: index(
      "teacher_assignments_section_idx"
    ).on(table.classSectionId, table.isActive),

    academicYearIndex: index(
      "teacher_assignments_year_idx"
    ).on(table.academicYear),
  })
);

// =====================================================
// 17. TEACHER PROFILES
// =====================================================

export const teacherProfiles = pgTable(
  "teacher_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    // Connects to the existing Better Auth account.
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, {
        onDelete: "cascade",
      }),

    employeeId: varchar("employee_id", {
      length: 50,
    })
      .notNull()
      .unique(),

    phone: varchar("phone", { length: 30 }).notNull(),

    alternatePhone: varchar("alternate_phone", {
      length: 30,
    }),

    gender: varchar("gender", { length: 30 }),

    dateOfBirth: date("date_of_birth"),

    joiningDate: date("joining_date").notNull(),

    designation: varchar("designation", {
      length: 100,
    }).notNull().default("Teacher"),

    qualification: varchar("qualification", {
      length: 180,
    }),

    specialization: varchar("specialization", {
      length: 180,
    }),

    experienceYears: integer("experience_years")
      .notNull()
      .default(0),

    address: text("address"),

    emergencyContactName: varchar(
      "emergency_contact_name",
      { length: 150 }
    ),

    emergencyContactPhone: varchar(
      "emergency_contact_phone",
      { length: 30 }
    ),

    employmentStatus: varchar("employment_status", {
      length: 30,
    })
      .notNull()
      .default("active"),

    notes: text("notes"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
    }),
  },
  (table) => ({
    employeeIdIndex: index(
      "teacher_profiles_employee_id_idx"
    ).on(table.employeeId),

    statusIndex: index(
      "teacher_profiles_status_idx"
    ).on(table.employmentStatus),

    joiningDateIndex: index(
      "teacher_profiles_joining_date_idx"
    ).on(table.joiningDate),
  })
);

// =====================================================
// 18. SCHOOL SUBJECTS
// =====================================================

export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    name: varchar("name", {
      length: 150,
    }).notNull(),

    code: varchar("code", {
      length: 50,
    })
      .notNull()
    .unique(),

   color: varchar("color", { length: 7 })
  .notNull()
  .default("#2563EB"),

     description: text("description"),

    isActive: boolean("is_active")
      .notNull()
      .default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    nameIndex: index(
      "subjects_name_idx"
    ).on(table.name),

    activeIndex: index(
      "subjects_active_idx"
    ).on(table.isActive),
  })
);

// =====================================================
// 19. TEACHER SUBJECT ASSIGNMENTS
// =====================================================

export const teacherSubjectAssignments = pgTable(
  "teacher_subject_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    teacherUserId: text("teacher_user_id")
      .notNull()
      .references(() => teacherProfiles.userId, {
        onDelete: "cascade",
      }),

    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, {
        onDelete: "restrict",
      }),

    classSectionId: uuid("class_section_id")
      .notNull()
      .references(() => classSections.id, {
        onDelete: "restrict",
      }),

    academicYear: varchar("academic_year", {
      length: 20,
    }).notNull(),

    isActive: boolean("is_active")
      .notNull()
      .default(true),

    assignedAt: timestamp("assigned_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    assignmentUnique: uniqueIndex(
      "teacher_subject_assignment_unique"
    ).on(
      table.teacherUserId,
      table.subjectId,
      table.classSectionId,
      table.academicYear
    ),

    teacherIndex: index(
      "teacher_subject_assignment_teacher_idx"
    ).on(table.teacherUserId, table.isActive),

    subjectIndex: index(
      "teacher_subject_assignment_subject_idx"
    ).on(table.subjectId, table.isActive),

    sectionIndex: index(
      "teacher_subject_assignment_section_idx"
    ).on(table.classSectionId, table.isActive),

    yearIndex: index(
      "teacher_subject_assignment_year_idx"
    ).on(table.academicYear),
  })
);

// =====================================================
// 20. CLASS PERIODS
// =====================================================

export const classPeriods = pgTable(
  "class_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    name: varchar("name", { length: 100 }).notNull(),

    startTime: varchar("start_time", {
      length: 10,
    }).notNull(),

    endTime: varchar("end_time", {
      length: 10,
    }).notNull(),

    // class or break
    periodType: varchar("period_type", {
      length: 20,
    })
      .notNull()
      .default("class"),

    sortOrder: integer("sort_order").notNull().default(1),

    isActive: boolean("is_active").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    orderIndex: index("class_periods_order_idx").on(
      table.sortOrder
    ),

    activeIndex: index("class_periods_active_idx").on(
      table.isActive
    ),
  })
);

// =====================================================
// 21. CLASS ROUTINE ENTRIES
// =====================================================

export const classRoutineEntries = pgTable(
  "class_routine_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    classSectionId: uuid("class_section_id")
      .notNull()
      .references(() => classSections.id, {
        onDelete: "restrict",
      }),

    periodId: uuid("period_id")
      .notNull()
      .references(() => classPeriods.id, {
        onDelete: "restrict",
      }),

    teacherSubjectAssignmentId: uuid(
      "teacher_subject_assignment_id"
    )
      .notNull()
      .references(() => teacherSubjectAssignments.id, {
        onDelete: "restrict",
      }),

    dayOfWeek: varchar("day_of_week", {
      length: 20,
    }).notNull(),

    academicYear: varchar("academic_year", {
      length: 20,
    }).notNull(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    sectionDayPeriodUnique: uniqueIndex(
      "class_routine_section_day_period_unique"
    ).on(
      table.classSectionId,
      table.dayOfWeek,
      table.periodId,
      table.academicYear
    ),

    sectionIndex: index(
      "class_routine_section_idx"
    ).on(table.classSectionId),

    assignmentIndex: index(
      "class_routine_assignment_idx"
    ).on(table.teacherSubjectAssignmentId),

    dayIndex: index(
      "class_routine_day_idx"
    ).on(table.dayOfWeek),

    yearIndex: index(
      "class_routine_year_idx"
    ).on(table.academicYear),
  })
);

// =====================================================
// 22. EXAMINATIONS
// =====================================================

export const examinations = pgTable(
  "examinations",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    name: varchar("name", { length: 180 }).notNull(),

    examinationType: varchar("examination_type", {
      length: 80,
    }).notNull(),

    academicYear: varchar("academic_year", {
      length: 20,
    }).notNull(),

    description: text("description"),

    startDate: date("start_date").notNull(),

    endDate: date("end_date").notNull(),

    status: examinationStatusEnum("status")
      .notNull()
      .default("draft"),

    // Overall or component-wise passing rule.
    passingRule: varchar("passing_rule", {
      length: 30,
    })
      .notNull()
      .default("overall"),

    instructions: text("instructions"),

    createdByUserId: varchar("created_by_user_id", {
      length: 255,
    }),

    publishedAt: timestamp("published_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
    }),
  },
  (table) => ({
    nameYearIndex: index(
      "examinations_name_year_idx"
    ).on(table.name, table.academicYear),

    statusIndex: index(
      "examinations_status_idx"
    ).on(table.status),

    yearIndex: index(
      "examinations_year_idx"
    ).on(table.academicYear),

    dateIndex: index(
      "examinations_start_date_idx"
    ).on(table.startDate),
  })
);

// =====================================================
// 23. EXAMINATION CLASS SECTIONS
// =====================================================

export const examClassSections = pgTable(
  "exam_class_sections",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, {
        onDelete: "restrict",
      }),

    classSectionId: uuid("class_section_id")
      .notNull()
      .references(() => classSections.id, {
        onDelete: "restrict",
      }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    examSectionUnique: uniqueIndex(
      "exam_class_sections_exam_section_unique"
    ).on(
      table.examinationId,
      table.classSectionId
    ),

    examinationIndex: index(
      "exam_class_sections_examination_idx"
    ).on(table.examinationId),

    sectionIndex: index(
      "exam_class_sections_section_idx"
    ).on(table.classSectionId),
  })
);

// =====================================================
// 24. EXAMINATION SCHEDULES
// =====================================================

export const examSchedules = pgTable(
  "exam_schedules",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    examClassSectionId: uuid("exam_class_section_id")
      .notNull()
      .references(() => examClassSections.id, {
        onDelete: "restrict",
      }),

    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, {
        onDelete: "restrict",
      }),

    teacherSubjectAssignmentId: uuid(
      "teacher_subject_assignment_id"
    ).references(() => teacherSubjectAssignments.id, {
      onDelete: "restrict",
    }),

    examDate: date("exam_date").notNull(),

    startTime: varchar("start_time", {
      length: 10,
    }).notNull(),

    endTime: varchar("end_time", {
      length: 10,
    }).notNull(),

    status: examScheduleStatusEnum("status")
      .notNull()
      .default("scheduled"),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    sectionSubjectUnique: uniqueIndex(
      "exam_schedules_section_subject_unique"
    ).on(
      table.examClassSectionId,
      table.subjectId
    ),

    sectionIndex: index(
      "exam_schedules_section_idx"
    ).on(table.examClassSectionId),

    subjectIndex: index(
      "exam_schedules_subject_idx"
    ).on(table.subjectId),

    dateIndex: index(
      "exam_schedules_date_idx"
    ).on(table.examDate),
  })
);

// =====================================================
// 25. EXAM MARK COMPONENTS
// =====================================================

export const examMarkComponents = pgTable(
  "exam_mark_components",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    examScheduleId: uuid("exam_schedule_id")
      .notNull()
      .references(() => examSchedules.id, {
        onDelete: "restrict",
      }),

    name: varchar("name", {
      length: 100,
    }).notNull(),

    fullMarks: integer("full_marks").notNull(),

    passMarks: integer("pass_marks").notNull(),

    sortOrder: integer("sort_order").notNull().default(1),

    isActive: boolean("is_active").notNull().default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    scheduleIndex: index(
      "exam_mark_components_schedule_idx"
    ).on(table.examScheduleId),

    scheduleNameUnique: uniqueIndex(
      "exam_mark_components_schedule_name_unique"
    ).on(table.examScheduleId, table.name),
  })
);

// =====================================================
// 26. EXAMINATION MARKS
// =====================================================

export const examMarks = pgTable(
  "exam_marks",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    examScheduleId: uuid("exam_schedule_id")
      .notNull()
      .references(() => examSchedules.id, {
        onDelete: "restrict",
      }),

    studentEnrollmentId: uuid("student_enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, {
        onDelete: "restrict",
      }),

    // Stores marks against each configured component ID.
    // Example: { "component-id-1": 55, "component-id-2": 15 }
    componentMarks: jsonb("component_marks")
      .notNull()
      .default({}),

    totalMarks: integer("total_marks"),

    status: examMarksStatusEnum("status")
      .notNull()
      .default("draft"),

    remarks: text("remarks"),

    enteredByUserId: varchar("entered_by_user_id", {
      length: 255,
    }),

    submittedAt: timestamp("submitted_at", {
      withTimezone: true,
    }),

    approvedByUserId: varchar("approved_by_user_id", {
      length: 255,
    }),

    approvedAt: timestamp("approved_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    scheduleStudentUnique: uniqueIndex(
      "exam_marks_schedule_student_unique"
    ).on(
      table.examScheduleId,
      table.studentEnrollmentId
    ),

    scheduleIndex: index(
      "exam_marks_schedule_idx"
    ).on(table.examScheduleId),

    enrollmentIndex: index(
      "exam_marks_enrollment_idx"
    ).on(table.studentEnrollmentId),

    statusIndex: index(
      "exam_marks_status_idx"
    ).on(table.status),
  })
);

// =====================================================
// 27. EXAMINATION GRADING SCALES
// =====================================================

export const examGradingScales = pgTable(
  "exam_grading_scales",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    grade: varchar("grade", {
      length: 10,
    }).notNull(),

    minimumPercentage: numeric("minimum_percentage", {
      precision: 5,
      scale: 2,
    }).notNull(),

    maximumPercentage: numeric("maximum_percentage", {
      precision: 5,
      scale: 2,
    }).notNull(),

    gradePoint: numeric("grade_point", {
      precision: 4,
      scale: 2,
    }).notNull(),

    remarks: varchar("remarks", {
      length: 100,
    }),

    sortOrder: integer("sort_order").notNull().default(1),

    isActive: boolean("is_active")
      .notNull()
      .default(true),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    gradeUnique: uniqueIndex(
      "exam_grading_scales_grade_unique"
    ).on(table.grade),

    orderIndex: index(
      "exam_grading_scales_order_idx"
    ).on(table.sortOrder),

    activeIndex: index(
      "exam_grading_scales_active_idx"
    ).on(table.isActive),
  })
);

// =====================================================
// 28. EXAMINATION RESULTS
// =====================================================

export const examResults = pgTable(
  "exam_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    examClassSectionId: uuid("exam_class_section_id")
      .notNull()
      .references(() => examClassSections.id, {
        onDelete: "restrict",
      }),

    studentEnrollmentId: uuid("student_enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, {
        onDelete: "restrict",
      }),

    obtainedMarks: integer("obtained_marks")
      .notNull()
      .default(0),

    totalMarks: integer("total_marks")
      .notNull()
      .default(0),

    percentage: numeric("percentage", {
      precision: 5,
      scale: 2,
    })
      .notNull()
      .default("0"),

    grade: varchar("grade", {
      length: 10,
    }),

    gradePoint: numeric("grade_point", {
      precision: 4,
      scale: 2,
    })
      .notNull()
      .default("0"),

    status: examResultStatusEnum("status")
      .notNull()
      .default("incomplete"),

    // Subject-wise result snapshot.
    subjectResults: jsonb("subject_results")
      .notNull()
      .default([]),

    calculatedAt: timestamp("calculated_at", {
      withTimezone: true,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    examStudentUnique: uniqueIndex(
      "exam_results_exam_student_unique"
    ).on(
      table.examClassSectionId,
      table.studentEnrollmentId
    ),

    examIndex: index("exam_results_exam_idx").on(
      table.examClassSectionId
    ),

    enrollmentIndex: index(
      "exam_results_enrollment_idx"
    ).on(table.studentEnrollmentId),

    statusIndex: index("exam_results_status_idx").on(
      table.status
    ),
  })
);

// =====================================================
// 29. EXAMINATION CMS SETTINGS
// =====================================================

export const examSettings = pgTable(
  "exam_settings",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    key: varchar("key", {
      length: 100,
    })
      .notNull()
      .unique(),

    value: jsonb("value").notNull(),

    description: text("description"),

    updatedByUserId: varchar("updated_by_user_id", {
      length: 255,
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    keyIndex: index(
      "exam_settings_key_idx"
    ).on(table.key),
  })
);