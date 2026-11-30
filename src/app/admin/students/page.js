
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Users,
  UserPlus,
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
  Loader2,
  GraduationCap,
  Phone,
  CalendarDays,
  AlertCircle,
  CheckCircle2,
  User,
  MapPin,
  BookOpen,
  UsersRound,
  Plus,
  Trash2,
  Eye,
  Pencil,
} from "lucide-react";

import { useSession } from "@/lib/auth-client";

const PAGE_SIZE = 20;

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const LABEL_CLASS = "mb-1.5 block text-xs font-semibold text-slate-700";

function getDhakaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

const initialForm = {
  admissionNumber: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  dateOfBirth: "",
  gender: "",
  bloodGroup: "",
  religion: "",
  photoUrl: "",
  previousSchool: "",
  previousClass: "",

  fatherName: "",
  fatherPhone: "",
  fatherOccupation: "",

  motherName: "",
  motherPhone: "",
  motherOccupation: "",

  guardianName: "",
  guardianRelationship: "",
  guardianPhone: "",

  village: "",
  postOffice: "",
  postalCode: "",
  unionName: "",
  upazila: "",
  district: "",
  presentAddress: "",
  permanentAddress: "",

  admissionDate: getDhakaDate(),
  academicYear: String(new Date().getFullYear()),
  classId: "",
  classSectionId: "",
  rollNumber: "",
  status: "active",

  emergencyContacts: [
    {
      contactName: "",
      relationship: "",
      phone: "",
    },
  ],
};

function getStatusStyle(status) {
  const styles = {
    active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    inactive: "bg-amber-50 text-amber-700 ring-amber-600/20",
    graduated: "bg-blue-50 text-blue-700 ring-blue-600/20",
    transferred: "bg-orange-50 text-orange-700 ring-orange-600/20",
  };

  return styles[status] || "bg-slate-100 text-slate-600 ring-slate-500/20";
}

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return "";

  const today = new Date();
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);

  if (Number.isNaN(birthDate.getTime()) || birthDate > today) {
    return "";
  }

  let age = today.getFullYear() - birthDate.getFullYear();

  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  return age;
}

function normalizePagination(pagination = {}, currentPage = 1) {
  const page = Math.max(
    1,
    Number(pagination.page) || currentPage
  );

  const limit = Math.max(
    1,
    Number(pagination.limit) || PAGE_SIZE
  );

  const totalItems = Math.max(
    0,
    Number(pagination.totalItems ?? pagination.total) || 0
  );

  const totalPages = Math.max(
    1,
    Number(pagination.totalPages) ||
      Math.ceil(totalItems / limit) ||
      1
  );

  const startItem =
    totalItems === 0
      ? 0
      : Number(pagination.startItem) || (page - 1) * limit + 1;

  const endItem =
    totalItems === 0
      ? 0
      : Number(pagination.endItem) ||
        Math.min(page * limit, totalItems);

  return {
    page,
    limit,
    total: totalItems,
    totalItems,
    totalPages,
    startItem,
    endItem,
  };
}

function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        <Icon size={18} />
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>

        {description && (
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        )}
      </div>
    </div>
  );
}

function FormField({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
  maxLength,
  min,
  max,
  disabled = false,
  children,
}) {
  return (
    <div className="min-w-0">
      <label className={LABEL_CLASS}>
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      {children || (
        <input
          type={type}
          name={name}
          value={value ?? ""}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          maxLength={maxLength}
          min={min}
          max={max}
          disabled={disabled}
          className={`${INPUT_CLASS} disabled:cursor-not-allowed disabled:bg-slate-50`}
        />
      )}
    </div>
  );
}

function FormSelect({
  label,
  name,
  value,
  onChange,
  options,
  placeholder = "Select an option",
  required = false,
  disabled = false,
}) {
  return (
    <div className="min-w-0">
      <label className={LABEL_CLASS}>
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      <select
        name={name}
        value={value ?? ""}
        onChange={onChange}
        required={required}
        disabled={disabled}
        className={`${INPUT_CLASS} disabled:cursor-not-allowed disabled:bg-slate-50`}
      >
        <option value="">{placeholder}</option>

        {options
          .filter((option) => option.value !== "")
          .map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
      </select>
    </div>
  );
}

export default function StudentsPage() {
  const { data: session, isPending: sessionPending } = useSession();

  const role = session?.user?.role;

  const canCreate = [
    "superAdmin",
    "principal",
    "teacher",
    "accountant",
  ].includes(role);

  const canEdit = ["superAdmin", "principal"].includes(role);

  const isTeacher = role === "teacher";
  const isStudent = role === "student";

  const [students, setStudents] = useState([]);

  const [pagination, setPagination] = useState(() =>
    normalizePagination()
  );

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const [academicYear, setAcademicYear] = useState(
    String(new Date().getFullYear())
  );

  const academicYears = useMemo(() => {
    const currentYear = new Date().getFullYear();

    return Array.from({ length: 6 }, (_, index) =>
      String(currentYear - index)
    );
  }, []);

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [classes, setClasses] = useState([]);
  const [classesLoading, setClassesLoading] = useState(false);
  const [classesError, setClassesError] = useState("");

  const selectedClass = useMemo(
    () => classes.find((item) => item.id === form.classId) || null,
    [classes, form.classId]
  );

  const availableSections = selectedClass?.sections || [];

  const age = calculateAge(form.dateOfBirth);

  // Load students.
  useEffect(() => {
    if (sessionPending || !session?.user || isStudent) {
      return;
    }

    if (isTeacher && !academicYear) {
      setStudents([]);
      setPagination(normalizePagination());
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        });

        if (search.trim()) {
          params.set("search", search.trim());
        }

        if (status) {
          params.set("status", status);
        }

        if (academicYear) {
          params.set("academicYear", academicYear);
        }

        const response = await fetch(
          `/api/students?${params.toString()}`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load students."
          );
        }

        setStudents(Array.isArray(result.data) ? result.data : []);

        setPagination(
          normalizePagination(result.pagination, page)
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Something went wrong.");
          setStudents([]);
          setPagination(normalizePagination());
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    sessionPending,
    session,
    isStudent,
    isTeacher,
    search,
    status,
    academicYear,
    page,
    refreshKey,
  ]);

  // Load active classes and sections for new registrations.
  useEffect(() => {
    if (!session?.user || sessionPending || isStudent) {
      return;
    }

    const controller = new AbortController();

    async function loadClasses() {
      try {
        setClassesLoading(true);
        setClassesError("");

        const response = await fetch("/api/academics/classes", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load classes."
          );
        }

        const activeClasses = (result.data || [])
          .filter((item) => item.isActive)
          .map((item) => ({
            ...item,
            sections: (item.sections || []).filter(
              (section) => section.isActive
            ),
          }));

        setClasses(activeClasses);
      } catch (err) {
        if (err.name !== "AbortError") {
          setClassesError(
            err.message || "Unable to load classes."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setClassesLoading(false);
        }
      }
    }

    loadClasses();

    return () => controller.abort();
  }, [session, sessionPending, isStudent]);

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]:
        name === "admissionNumber"
          ? value.toUpperCase()
          : value,
    }));
  }

  function handleEmergencyChange(index, event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      emergencyContacts: previous.emergencyContacts.map(
        (contact, contactIndex) =>
          contactIndex === index
            ? { ...contact, [name]: value }
            : contact
      ),
    }));
  }

  function addEmergencyContact() {
    setForm((previous) => ({
      ...previous,
      emergencyContacts: [
        ...previous.emergencyContacts,
        {
          contactName: "",
          relationship: "",
          phone: "",
        },
      ],
    }));
  }

  function removeEmergencyContact(index) {
    setForm((previous) => ({
      ...previous,
      emergencyContacts: previous.emergencyContacts.filter(
        (_, contactIndex) => contactIndex !== index
      ),
    }));
  }

  function resetRegistrationForm() {
    setForm({
      ...initialForm,
      admissionDate: getDhakaDate(),
      academicYear: String(new Date().getFullYear()),
    });

    setFormError("");
    setEditingStudentId(null);
  }

  // Load student information for profile editing.
  async function handleEditStudent(studentId) {
    try {
      setFormError("");
      setSuccessMessage("");
      setError("");
      setSaving(true);

      const response = await fetch(`/api/students/${studentId}`, {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load student information."
        );
      }

      const {
        student,
        guardian,
        address,
        emergencyContacts,
      } = result.data;

      // An enrollment is NOT required to edit a student profile.
      if (!student) {
        throw new Error("Student information was not found.");
      }

      setForm({
        admissionNumber: student.admissionNumber || "",
        firstName: student.firstName || "",
        lastName: student.lastName || "",
        email: student.email || "",
        phone: student.phone || "",
        dateOfBirth: student.dateOfBirth
          ? String(student.dateOfBirth).slice(0, 10)
          : "",
        gender: student.gender || "",
        bloodGroup: student.bloodGroup || "",
        religion: student.religion || "",
        photoUrl: student.photoUrl || "",
        previousSchool: student.previousSchool || "",
        previousClass: student.previousClass || "",

        fatherName: guardian?.fatherName || "",
        fatherPhone: guardian?.fatherPhone || "",
        fatherOccupation: guardian?.fatherOccupation || "",
        motherName: guardian?.motherName || "",
        motherPhone: guardian?.motherPhone || "",
        motherOccupation: guardian?.motherOccupation || "",
        guardianName: guardian?.guardianName || "",
        guardianRelationship: guardian?.guardianRelationship || "",
        guardianPhone: guardian?.guardianPhone || "",

        village: address?.village || "",
        postOffice: address?.postOffice || "",
        postalCode: address?.postalCode || "",
        unionName: address?.unionName || "",
        upazila: address?.upazila || "",
        district: address?.district || "",
        presentAddress: address?.presentAddress || "",
        permanentAddress: address?.permanentAddress || "",

        admissionDate: student.admissionDate
          ? String(student.admissionDate).slice(0, 10)
          : "",
        academicYear: "",
        classId: "",
        classSectionId: "",
        rollNumber: "",
        status: student.status || "active",

        emergencyContacts: emergencyContacts?.length
          ? emergencyContacts.map((contact) => ({
              contactName: contact.contactName || "",
              relationship: contact.relationship || "",
              phone: contact.phone || "",
            }))
          : [{ contactName: "", relationship: "", phone: "" }],
      });

      setEditingStudentId(studentId);
      setShowForm(true);

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        err.message || "Unable to load student information."
      );
    } finally {
      setSaving(false);
    }
  }

  // Register a new student or update an existing student profile.
  async function handleRegister(event) {
    event.preventDefault();

    setFormError("");
    setSuccessMessage("");

    const isEditing = Boolean(editingStudentId);

    if (!form.admissionNumber.trim() || !form.firstName.trim()) {
      setFormError(
        "Admission number and first name are required."
      );
      return;
    }

    if (!form.admissionDate) {
      setFormError("Admission date is required.");
      return;
    }

    // Academic placement is required only for new registrations.
    if (!isEditing) {
      if (!form.academicYear.trim()) {
        setFormError("Academic year is required.");
        return;
      }

      if (!form.classId || !form.classSectionId) {
        setFormError("Please select a class and section.");
        return;
      }

      if (!form.rollNumber.trim()) {
        setFormError("Please enter the student's roll number.");
        return;
      }
    }

    if (
      form.dateOfBirth &&
      new Date(`${form.dateOfBirth}T00:00:00`) > new Date()
    ) {
      setFormError("Date of birth cannot be in the future.");
      return;
    }

    const validEmergencyContacts = form.emergencyContacts.filter(
      (contact) =>
        contact.contactName.trim() ||
        contact.phone.trim() ||
        contact.relationship.trim()
    );

    const incompleteEmergencyContact =
      validEmergencyContacts.some(
        (contact) =>
          !contact.contactName.trim() ||
          !contact.phone.trim()
      );

    if (incompleteEmergencyContact) {
      setFormError(
        "Please complete the name and phone number for each emergency contact, or remove the empty contact."
      );
      return;
    }

    try {
      setSaving(true);

      const payload = {
        ...form,
        admissionNumber: form.admissionNumber.trim().toUpperCase(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        emergencyContacts: validEmergencyContacts,
      };

      // Only registration creates an academic enrollment.
      if (!isEditing) {
        payload.academicYear = form.academicYear.trim();
        payload.classId = form.classId;
        payload.classSectionId = form.classSectionId;
        payload.rollNumber = form.rollNumber.trim();
      } else {
        // Explicitly remove academic placement from profile updates.
        delete payload.academicYear;
        delete payload.classId;
        delete payload.classSectionId;
        delete payload.rollNumber;
      }

      const response = await fetch(
        isEditing
          ? `/api/students/${editingStudentId}`
          : "/api/students",
        {
          method: isEditing ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Student registration failed."
        );
      }

      const savedName = [form.firstName, form.lastName]
        .filter(Boolean)
        .join(" ");

      setSuccessMessage(
        isEditing
          ? `Student ${savedName} updated successfully.`
          : `Student ${savedName} registered successfully.`
      );

      resetRegistrationForm();
      setShowForm(false);
      setSearch("");
      setStatus("");
      setPage(1);
      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      setFormError(
        err.message || "Unable to save student information."
      );
    } finally {
      setSaving(false);
    }
  }

  function changePage(nextPage) {
    if (nextPage < 1 || nextPage > pagination.totalPages) {
      return;
    }

    setPage(nextPage);
  }

  function changeAcademicYear(value) {
    if (isTeacher && !value) {
      return;
    }

    setAcademicYear(value);
    setPage(1);
  }

  if (sessionPending) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2
          className="animate-spin text-blue-600"
          size={30}
        />
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  if (isStudent) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <GraduationCap
            size={42}
            className="mx-auto text-blue-600"
          />

          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Student Profile
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Student directory access is not available for student
            accounts. Your personal profile will be available in
            the My Profile section.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Users size={21} />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Student Management
            </h1>

            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Manage student records and registration
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => {
                if (showForm) {
                  setShowForm(false);
                  resetRegistrationForm();
                } else {
                  resetRegistrationForm();
                  setShowForm(true);
                }

                setFormError("");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              {showForm ? <X size={17} /> : <UserPlus size={17} />}
              {showForm ? "Close Form" : "Register Student"}
            </button>
          )}
        </div>
      </div>

      {/* Success message */}
      {successMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 size={19} className="shrink-0" />

          <p className="flex-1">{successMessage}</p>

          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            aria-label="Dismiss message"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Registration and profile editing form */}
      {showForm && canCreate && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="font-bold text-slate-900">
              {editingStudentId
                ? "Edit Student Information"
                : "Register New Student"}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {editingStudentId
                ? "Update the student's personal, family, address and emergency contact information."
                : "Complete the student's personal, family, address and academic information."}
            </p>
          </div>

          <form
            onSubmit={handleRegister}
            className="space-y-8 p-5 sm:p-6"
          >
            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={18} className="shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Student information */}
            <section>
              <SectionHeading
                icon={User}
                title="Student Information"
                description="Basic identity and personal details of the student."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField
                  label="Admission Number"
                  name="admissionNumber"
                  value={form.admissionNumber}
                  onChange={handleFormChange}
                  placeholder="e.g. ADM-2026-001"
                  required
                  maxLength={50}
                />

                <FormField
                  label="First Name"
                  name="firstName"
                  value={form.firstName}
                  onChange={handleFormChange}
                  placeholder="Student first name"
                  required
                  maxLength={100}
                />

                <FormField
                  label="Last Name"
                  name="lastName"
                  value={form.lastName}
                  onChange={handleFormChange}
                  placeholder="Student last name"
                  maxLength={100}
                />

                <FormField
                  label="Email Address"
                  name="email"
                  value={form.email}
                  onChange={handleFormChange}
                  type="email"
                  placeholder="student@example.com"
                  maxLength={255}
                />

                <FormField
                  label="Phone Number"
                  name="phone"
                  value={form.phone}
                  onChange={handleFormChange}
                  type="tel"
                  placeholder="01XXXXXXXXX"
                  maxLength={30}
                />

                <div>
                  <FormField
                    label="Date of Birth"
                    name="dateOfBirth"
                    value={form.dateOfBirth}
                    onChange={handleFormChange}
                    type="date"
                    max={getDhakaDate()}
                  />

                  {age !== "" && (
                    <p className="mt-1.5 text-xs font-medium text-blue-600">
                      Calculated age: {age} years
                    </p>
                  )}
                </div>

                <FormSelect
                  label="Gender"
                  name="gender"
                  value={form.gender}
                  onChange={handleFormChange}
                  options={[
                    { value: "male", label: "Male" },
                    { value: "female", label: "Female" },
                    { value: "other", label: "Other" },
                  ]}
                  required
                />

                <FormSelect
                  label="Blood Group"
                  name="bloodGroup"
                  value={form.bloodGroup}
                  onChange={handleFormChange}
                  options={[
                    { value: "A+", label: "A+" },
                    { value: "A-", label: "A-" },
                    { value: "B+", label: "B+" },
                    { value: "B-", label: "B-" },
                    { value: "AB+", label: "AB+" },
                    { value: "AB-", label: "AB-" },
                    { value: "O+", label: "O+" },
                    { value: "O-", label: "O-" },
                  ]}
                />

                <FormSelect
                  label="Religion"
                  name="religion"
                  value={form.religion}
                  onChange={handleFormChange}
                  options={[
                    { value: "Islam", label: "Islam" },
                    { value: "Hinduism", label: "Hinduism" },
                    { value: "Christianity", label: "Christianity" },
                    { value: "Buddhism", label: "Buddhism" },
                    { value: "Other", label: "Other" },
                  ]}
                />

                <FormField
                  label="Photo URL"
                  name="photoUrl"
                  value={form.photoUrl}
                  onChange={handleFormChange}
                  placeholder="https://example.com/photo.jpg"
                  maxLength={1000}
                />

                <FormField
                  label="Previous School"
                  name="previousSchool"
                  value={form.previousSchool}
                  onChange={handleFormChange}
                  placeholder="Previous school name"
                  maxLength={255}
                />

                <FormField
                  label="Previous Class"
                  name="previousClass"
                  value={form.previousClass}
                  onChange={handleFormChange}
                  placeholder="e.g. Class 5"
                  maxLength={100}
                />
              </div>
            </section>

            {/* Admission and academic information */}
            <section>
              <SectionHeading
                icon={GraduationCap}
                title={
                  editingStudentId
                    ? "Admission Information"
                    : "Admission & Academic Information"
                }
                description={
                  editingStudentId
                    ? "Update the student's admission date and status. Academic placement is managed separately."
                    : "Assign the student to an academic year, class and section."
                }
              />

              {!editingStudentId && classesError && (
                <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {classesError}
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField
                  label="Admission Date"
                  name="admissionDate"
                  value={form.admissionDate}
                  onChange={handleFormChange}
                  type="date"
                  required
                />

                {editingStudentId && (
                  <FormSelect
                    label="Student Status"
                    name="status"
                    value={form.status}
                    onChange={handleFormChange}
                    options={[
                      { value: "active", label: "Active" },
                      { value: "inactive", label: "Inactive" },
                      { value: "graduated", label: "Graduated" },
                      { value: "transferred", label: "Transferred" },
                    ]}
                  />
                )}

                {!editingStudentId && (
                  <>
                    <FormField
                      label="Academic Year"
                      name="academicYear"
                      value={form.academicYear}
                      onChange={handleFormChange}
                      placeholder="e.g. 2026"
                      required
                      maxLength={4}
                    />

                    <FormSelect
                      label="Class"
                      name="classId"
                      value={form.classId}
                      onChange={(event) => {
                        const selectedClassId = event.target.value;

                        setForm((previous) => ({
                          ...previous,
                          classId: selectedClassId,
                          classSectionId: "",
                        }));
                      }}
                      options={classes.map((schoolClass) => ({
                        value: schoolClass.id,
                        label: schoolClass.name,
                      }))}
                      placeholder={
                        classesLoading
                          ? "Loading classes..."
                          : "Select class"
                      }
                      disabled={classesLoading}
                      required
                    />

                    <FormSelect
                      label="Section / Group"
                      name="classSectionId"
                      value={form.classSectionId}
                      onChange={handleFormChange}
                      options={availableSections.map((section) => ({
                        value: section.id,
                        label: section.name,
                      }))}
                      placeholder="Select section"
                      disabled={
                        !form.classId ||
                        availableSections.length === 0
                      }
                      required
                    />

                    <FormField
                      label="Roll Number"
                      name="rollNumber"
                      value={form.rollNumber}
                      onChange={handleFormChange}
                      placeholder="Enter roll number"
                      required
                      maxLength={20}
                    />
                  </>
                )}
              </div>
            </section>

            {/* Father's information */}
            <section>
              <SectionHeading
                icon={User}
                title="Father's Information"
                description="Father or first parent contact information."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField
                  label="Father's Name"
                  name="fatherName"
                  value={form.fatherName}
                  onChange={handleFormChange}
                  placeholder="Father's full name"
                  maxLength={150}
                />

                <FormField
                  label="Father's Phone"
                  name="fatherPhone"
                  value={form.fatherPhone}
                  onChange={handleFormChange}
                  type="tel"
                  placeholder="01XXXXXXXXX"
                  maxLength={30}
                />

                <FormField
                  label="Father's Occupation"
                  name="fatherOccupation"
                  value={form.fatherOccupation}
                  onChange={handleFormChange}
                  placeholder="Occupation"
                  maxLength={150}
                />
              </div>
            </section>

            {/* Mother's information */}
            <section>
              <SectionHeading
                icon={User}
                title="Mother's Information"
                description="Mother or second parent contact information."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField
                  label="Mother's Name"
                  name="motherName"
                  value={form.motherName}
                  onChange={handleFormChange}
                  placeholder="Mother's full name"
                  maxLength={150}
                />

                <FormField
                  label="Mother's Phone"
                  name="motherPhone"
                  value={form.motherPhone}
                  onChange={handleFormChange}
                  type="tel"
                  placeholder="01XXXXXXXXX"
                  maxLength={30}
                />

                <FormField
                  label="Mother's Occupation"
                  name="motherOccupation"
                  value={form.motherOccupation}
                  onChange={handleFormChange}
                  placeholder="Occupation"
                  maxLength={150}
                />
              </div>
            </section>

            {/* Guardian information */}
            <section>
              <SectionHeading
                icon={UsersRound}
                title="Guardian Information"
                description="Optional alternative guardian details."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField
                  label="Guardian's Name"
                  name="guardianName"
                  value={form.guardianName}
                  onChange={handleFormChange}
                  placeholder="Guardian's full name"
                  maxLength={150}
                />

                <FormField
                  label="Relationship"
                  name="guardianRelationship"
                  value={form.guardianRelationship}
                  onChange={handleFormChange}
                  placeholder="e.g. Uncle, Aunt"
                  maxLength={100}
                />

                <FormField
                  label="Guardian's Phone"
                  name="guardianPhone"
                  value={form.guardianPhone}
                  onChange={handleFormChange}
                  type="tel"
                  placeholder="01XXXXXXXXX"
                  maxLength={30}
                />
              </div>
            </section>

            {/* Address information */}
            <section>
              <SectionHeading
                icon={MapPin}
                title="Address Information"
                description="Student's present and permanent address."
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormField
                  label="Village"
                  name="village"
                  value={form.village}
                  onChange={handleFormChange}
                  placeholder="Village name"
                  maxLength={150}
                />

                <FormField
                  label="Post Office"
                  name="postOffice"
                  value={form.postOffice}
                  onChange={handleFormChange}
                  placeholder="Post office"
                  maxLength={150}
                />

                <FormField
                  label="Postal Code"
                  name="postalCode"
                  value={form.postalCode}
                  onChange={handleFormChange}
                  placeholder="Postal code"
                  maxLength={20}
                />

                <FormField
                  label="Union"
                  name="unionName"
                  value={form.unionName}
                  onChange={handleFormChange}
                  placeholder="Union name"
                  maxLength={150}
                />

                <FormField
                  label="Upazila"
                  name="upazila"
                  value={form.upazila}
                  onChange={handleFormChange}
                  placeholder="Upazila name"
                  maxLength={150}
                />

                <FormField
                  label="District"
                  name="district"
                  value={form.district}
                  onChange={handleFormChange}
                  placeholder="District name"
                  maxLength={150}
                />

                <div className="sm:col-span-2 lg:col-span-3">
                  <FormField
                    label="Present Address"
                    name="presentAddress"
                    value={form.presentAddress}
                    onChange={handleFormChange}
                    placeholder="Enter complete present address"
                    maxLength={1000}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <FormField
                    label="Permanent Address"
                    name="permanentAddress"
                    value={form.permanentAddress}
                    onChange={handleFormChange}
                    placeholder="Enter complete permanent address"
                    maxLength={1000}
                  />
                </div>
              </div>
            </section>

            {/* Emergency contacts */}
            <section>
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <SectionHeading
                  icon={Phone}
                  title="Emergency Contacts"
                  description="Add people the school can contact in an emergency."
                />

                <button
                  type="button"
                  onClick={addEmergencyContact}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                >
                  <Plus size={15} />
                  Add Contact
                </button>
              </div>

              <div className="space-y-4">
                {form.emergencyContacts.map((contact, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-semibold text-slate-700">
                        Emergency Contact {index + 1}
                      </p>

                      {form.emergencyContacts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeEmergencyContact(index)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <FormField
                        label="Contact Name"
                        name="contactName"
                        value={contact.contactName}
                        onChange={(event) =>
                          handleEmergencyChange(index, event)
                        }
                        placeholder="Full name"
                        maxLength={150}
                      />

                      <FormField
                        label="Relationship"
                        name="relationship"
                        value={contact.relationship}
                        onChange={(event) =>
                          handleEmergencyChange(index, event)
                        }
                        placeholder="e.g. Uncle, Aunt"
                        maxLength={100}
                      />

                      <FormField
                        label="Phone Number"
                        name="phone"
                        value={contact.phone}
                        onChange={(event) =>
                          handleEmergencyChange(index, event)
                        }
                        placeholder="01XXXXXXXXX"
                        type="tel"
                        maxLength={30}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Form actions */}
            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetRegistrationForm();
                }}
                disabled={saving}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={17} />
                )}

                {saving
                  ? "Saving..."
                  : editingStudentId
                    ? "Update Student"
                    : "Register Student"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Student statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Total Students
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-900">
                {pagination.totalItems}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users size={22} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Current Academic Year
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-900">
                {academicYear || "All"}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CalendarDays size={22} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Current Page
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-900">
                {pagination.page}
                <span className="ml-1 text-base font-medium text-slate-400">
                  / {pagination.totalPages}
                </span>
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <BookOpen size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* Student directory */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="font-bold text-slate-900">
                Student Directory
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Search and manage registered students.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1 sm:min-w-[240px]">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name or admission number..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="graduated">Graduated</option>
                <option value="transferred">Transferred</option>
              </select>

              <select
                value={academicYear}
                onChange={(event) =>
                  changeAcademicYear(event.target.value)
                }
                disabled={isTeacher && academicYears.length === 0}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50"
              >
                {!isTeacher && (
                  <option value="">All Academic Years</option>
                )}

                {academicYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {error && (
          <div className="m-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center gap-3">
            <Loader2
              size={30}
              className="animate-spin text-blue-600"
            />

            <p className="text-sm text-slate-500">
              Loading students...
            </p>
          </div>
        ) : students.length === 0 ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center px-5 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Users size={27} />
            </div>

            <h3 className="mt-4 font-semibold text-slate-800">
              No students found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {search || status || academicYear
                ? "Try changing your search or filters."
                : "No students have been registered yet."}
            </p>

            {canCreate &&
              !search &&
              !status &&
              !academicYear && (
                <button
                  type="button"
                  onClick={() => {
                    resetRegistrationForm();
                    setShowForm(true);
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <UserPlus size={16} />
                  Register First Student
                </button>
              )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px] text-left">
                <thead className="bg-slate-50">
                  <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Admission No.</th>
                    <th className="px-5 py-4">Class / Section</th>
                    <th className="px-5 py-4">Roll</th>
                    <th className="px-5 py-4">Phone</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => (
                    <tr
                      key={student.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {student.photoUrl ? (
                            <img
                              src={student.photoUrl}
                              alt={`${student.firstName} ${student.lastName || ""}`}
                              className="h-10 w-10 rounded-full border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600">
                              {student.firstName
                                ?.charAt(0)
                                ?.toUpperCase() || "S"}
                            </div>
                          )}

                          <div>
                            <p className="font-semibold text-slate-800">
                              {student.firstName} {student.lastName}
                            </p>

                            <p className="mt-0.5 text-xs text-slate-400">
                              {student.email || "No email"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm font-medium text-slate-700">
                        {student.admissionNumber}
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-slate-700">
                          {student.className || "—"}
                        </p>

                        <p className="mt-0.5 text-xs text-slate-400">
                          {student.sectionName || "—"}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {student.rollNumber || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm text-slate-600">
                        {student.phone || "—"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(student.status)}`}
                        >
                          {student.status || "active"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <a
                            href={`/admin/students/${student.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Eye size={14} />
                            View
                          </a>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                handleEditStudent(student.id)
                              }
                              disabled={saving}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile student cards */}
            <div className="space-y-3 p-4 md:hidden">
              {students.map((student) => (
                <div
                  key={student.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start gap-3">
                    {student.photoUrl ? (
                      <img
                        src={student.photoUrl}
                        alt={`${student.firstName} ${student.lastName || ""}`}
                        className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 font-bold text-blue-600">
                        {student.firstName
                          ?.charAt(0)
                          ?.toUpperCase() || "S"}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">
                        {student.firstName} {student.lastName}
                      </p>

                      <p className="mt-0.5 text-xs text-slate-500">
                        {student.admissionNumber}
                      </p>

                      <span
                        className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(student.status)}`}
                      >
                        {student.status || "active"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Class / Section
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {student.className || "—"} /{" "}
                        {student.sectionName || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Roll Number
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {student.rollNumber || "—"}
                      </p>
                    </div>

                    <div className="col-span-2">
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Phone
                      </p>

                      <p className="mt-1 text-sm text-slate-700">
                        {student.phone || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <a
                      href={`/admin/students/${student.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                    >
                      <Eye size={15} />
                      View Details
                    </a>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          handleEditStudent(student.id)
                        }
                        disabled={saving}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                      >
                        <Pencil size={15} />
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pagination */}
        {!loading && pagination.totalItems > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-700">
                {pagination.startItem}–{pagination.endItem}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-700">
                {pagination.totalItems}
              </span>{" "}
              students
            </p>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => changePage(page - 1)}
                disabled={page <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={15} />
                Previous
              </button>

              <span className="px-2 text-xs font-medium text-slate-500">
                Page {pagination.page} of {pagination.totalPages}
              </span>

              <button
                type="button"
                onClick={() => changePage(page + 1)}
                disabled={page >= pagination.totalPages}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
