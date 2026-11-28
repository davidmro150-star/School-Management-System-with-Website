
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Users,
  GraduationCap,
  Layers3,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Filter,
  ClipboardList,
  ArrowUpRight,
  BookMarked,
  CalendarDays,
  Sparkles,
} from "lucide-react";

const PAGE_SIZE = 10;

const initialForm = {
  teacherUserId: "",
  subjectId: "",
  classSectionId: "",
  academicYear: String(new Date().getFullYear()),
};

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function Field({ label, required, children }) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-sm font-semibold text-slate-700">
        {label}
        {required && <span className="ml-1 text-rose-500">*</span>}
      </span>
      {children}
    </label>
  );
}

function Select({ children, ...props }) {
  return (
    <select
      {...props}
      className={`w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 ${props.className || ""}`}
    >
      {children}
    </select>
  );
}

function Input(props) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 ${props.className || ""}`}
    />
  );
}

function StatCard({ title, value, description, icon, color }) {
  const styles = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-400">{description}</p>
        </div>

        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styles[color]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ active }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold ${
        active
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
          : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? "bg-emerald-500" : "bg-slate-400"
        }`}
      />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function EmptyState({ title, description, icon }) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-slate-500">
        {description}
      </p>
    </div>
  );
}

function InfoItem({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold text-slate-700">
        {value || "—"}
      </p>
    </div>
  );
}

export default function TeacherSubjectAssignmentsPage() {
  const [assignments, setAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [sections, setSections] = useState([]);
  const [classAssignments, setClassAssignments] = useState([]);

  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [assignmentResponse, optionsResponse] = await Promise.all([
        fetch("/api/teacher-subject-assignments", {
          cache: "no-store",
        }),
        fetch("/api/teacher-subject-assignments/options", {
          cache: "no-store",
        }),
      ]);

      const [assignmentResult, optionsResult] = await Promise.all([
        assignmentResponse.json(),
        optionsResponse.json(),
      ]);

      if (!assignmentResponse.ok || !assignmentResult.success) {
        throw new Error(
          assignmentResult.message || "Unable to load assignments."
        );
      }

      if (!optionsResponse.ok || !optionsResult.success) {
        throw new Error(
          optionsResult.message || "Unable to load assignment options."
        );
      }

      setAssignments(
        Array.isArray(assignmentResult.data)
          ? assignmentResult.data
          : []
      );

      const options = optionsResult.data || {};

      setTeachers(Array.isArray(options.teachers) ? options.teachers : []);
      setSubjects(Array.isArray(options.subjects) ? options.subjects : []);
      setSections(Array.isArray(options.sections) ? options.sections : []);
      setClassAssignments(
        Array.isArray(options.classAssignments)
          ? options.classAssignments
          : []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading the page."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const availableSections = useMemo(() => {
    if (!form.teacherUserId || !form.academicYear.trim()) return [];

    const validSectionIds = new Set(
      classAssignments
        .filter(
          (assignment) =>
            assignment.teacherUserId === form.teacherUserId &&
            assignment.academicYear === form.academicYear.trim()
        )
        .map((assignment) => assignment.classSectionId)
    );

    return sections.filter((section) => validSectionIds.has(section.id));
  }, [form.teacherUserId, form.academicYear, classAssignments, sections]);

  useEffect(() => {
    if (
      form.classSectionId &&
      !availableSections.some(
        (section) => section.id === form.classSectionId
      )
    ) {
      setForm((previous) => ({
        ...previous,
        classSectionId: "",
      }));
    }
  }, [availableSections, form.classSectionId]);

  const filteredAssignments = useMemo(() => {
    const value = search.trim().toLowerCase();

    return assignments.filter((item) => {
      const matchesSearch =
        !value ||
        [
          item.teacherName,
          item.employeeId,
          item.phone,
          item.subjectName,
          item.subjectCode,
          item.className,
          item.sectionName,
          item.academicYear,
        ].some((field) =>
          String(field || "").toLowerCase().includes(value)
        );

      const matchesYear =
        yearFilter === "all" || item.academicYear === yearFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && item.isActive) ||
        (statusFilter === "inactive" && !item.isActive);

      return matchesSearch && matchesYear && matchesStatus;
    });
  }, [assignments, search, yearFilter, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAssignments.length / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const paginatedAssignments = filteredAssignments.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const activeCount = assignments.filter((item) => item.isActive).length;
  const inactiveCount = assignments.length - activeCount;

  const years = [
    ...new Set(assignments.map((item) => item.academicYear)),
  ].sort((a, b) => b.localeCompare(a));

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
      ...(field === "teacherUserId" || field === "academicYear"
        ? { classSectionId: "" }
        : {}),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const payload = {
      ...form,
      academicYear: form.academicYear.trim(),
    };

    if (
      !payload.teacherUserId ||
      !payload.subjectId ||
      !payload.classSectionId ||
      !payload.academicYear
    ) {
      setError("Please complete all required fields.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/teacher-subject-assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save assignment.");
      }

      setSuccess(result.message || "Assignment saved successfully.");
      setForm(initialForm);
      setCurrentPage(1);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save assignment."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleAssignment(assignment) {
    const nextStatus = !assignment.isActive;

    const confirmed = window.confirm(
      nextStatus
        ? `Activate ${assignment.subjectName} for ${assignment.teacherName}?`
        : `Deactivate ${assignment.subjectName} for ${assignment.teacherName}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setUpdatingId(assignment.id);

    try {
      const response = await fetch("/api/teacher-subject-assignments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId: assignment.id,
          isActive: nextStatus,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update assignment.");
      }

      setSuccess(result.message || "Assignment status updated.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update assignment."
      );
    } finally {
      setUpdatingId("");
    }
  }

  function clearFilters() {
    setSearch("");
    setYearFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-10">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-400">
            <span>Academics</span>
            <span>/</span>
            <span className="text-indigo-600">
              Teacher Subject Assignments
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/20">
              <BookMarked size={23} />
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Teacher Subject Assignments
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Manage teaching responsibilities across classes and academic years.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <Link
            href="/admin/teacher-assignments"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <ClipboardList size={16} />
            Class Assignments
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>

      {/* ALERTS */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      {/* SUMMARY */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Assignments"
          value={assignments.length}
          description="All recorded subject assignments"
          icon={<BookOpen size={21} />}
          color="indigo"
        />

        <StatCard
          title="Active Assignments"
          value={activeCount}
          description="Currently active teaching responsibilities"
          icon={<CheckCircle2 size={21} />}
          color="emerald"
        />

        <StatCard
          title="Inactive Assignments"
          value={inactiveCount}
          description="Deactivated assignment records"
          icon={<XCircle size={21} />}
          color="amber"
        />
      </div>

      {/* CREATE FORM */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Plus size={20} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">
                Create Subject Assignment
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Define which subject a teacher will teach in a class.
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
            <Sparkles size={13} />
            New Assignment
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-x-5 gap-y-5 md:grid-cols-2 xl:grid-cols-4">
            <Field label="Teacher" required>
              <Select
                value={form.teacherUserId}
                onChange={(event) =>
                  updateForm("teacherUserId", event.target.value)
                }
                required
              >
                <option value="">Select a teacher</option>
                {teachers.map((teacher) => (
                  <option key={teacher.userId} value={teacher.userId}>
                    {teacher.name} ({teacher.employeeId})
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Subject" required>
              <Select
                value={form.subjectId}
                onChange={(event) =>
                  updateForm("subjectId", event.target.value)
                }
                required
              >
                <option value="">Select a subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Academic Year" required>
              <Input
                type="text"
                value={form.academicYear}
                onChange={(event) =>
                  updateForm("academicYear", event.target.value)
                }
                placeholder="Example: 2026"
                maxLength={20}
                required
              />
            </Field>

            <Field label="Class & Section" required>
              <Select
                value={form.classSectionId}
                onChange={(event) =>
                  updateForm("classSectionId", event.target.value)
                }
                required
                disabled={
                  !form.teacherUserId ||
                  !form.academicYear.trim() ||
                  availableSections.length === 0
                }
              >
                <option value="">
                  {!form.teacherUserId
                    ? "Select a teacher first"
                    : availableSections.length === 0
                      ? "No assigned sections"
                      : "Select class and section"}
                </option>

                {availableSections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.className} - {section.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {/* HELPFUL FORM STATES */}
          {teachers.length === 0 && (
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <Users size={19} className="mt-0.5 shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-semibold text-amber-900">
                  No active teachers available
                </p>
                <p className="mt-1 text-xs leading-5 text-amber-800">
                  Add or activate a teacher before creating an assignment.
                </p>
              </div>
            </div>
          )}

          {subjects.length === 0 && (
            <div className="mt-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <BookOpen size={19} className="mt-0.5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    No active subjects found
                  </p>
                  <p className="mt-1 text-xs leading-5 text-amber-800">
                    Add subjects to your academic subject list before assigning them to teachers.
                  </p>
                </div>
              </div>

              <Link
                href="/admin/subjects"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                Manage Subjects
                <ArrowUpRight size={14} />
              </Link>
            </div>
          )}

          {form.teacherUserId &&
            form.academicYear.trim() &&
            availableSections.length === 0 && (
              <div className="mt-5 flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <GraduationCap size={20} className="mt-0.5 shrink-0 text-blue-600" />
                  <div>
                    <p className="text-sm font-semibold text-blue-900">
                      No class assignment found
                    </p>
                    <p className="mt-1 text-xs leading-5 text-blue-800">
                      This teacher must first be assigned to a class section for academic year {form.academicYear}.
                    </p>
                  </div>
                </div>

                <Link
                  href="/admin/teacher-assignments"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                >
                  Assign Class
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            )}

          <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-xs leading-5 text-slate-400">
              Subject assignments are available only for active teacher-to-class assignments.
            </p>

            <button
              type="submit"
              disabled={
                saving ||
                loading ||
                teachers.length === 0 ||
                subjects.length === 0 ||
                availableSections.length === 0
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Saving Assignment...
                </>
              ) : (
                <>
                  <Plus size={17} />
                  Create Assignment
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* ASSIGNMENT RECORDS */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="font-bold text-slate-900">
              Subject Assignment Records
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Review and manage teacher subject allocations.
            </p>
          </div>

          <div className="inline-flex w-fit items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500">
            <Layers3 size={15} />
            {filteredAssignments.length} records
          </div>
        </div>

        {/* FILTER BAR */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/60 p-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search teacher, subject, class or code..."
              className="pl-10"
            />
          </div>

          <Select
            value={yearFilter}
            onChange={(event) => {
              setYearFilter(event.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All Academic Years</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
          <p className="text-xs text-slate-500">
            Showing{" "}
            {filteredAssignments.length === 0
              ? 0
              : (safePage - 1) * PAGE_SIZE + 1}
            {"–"}
            {Math.min(safePage * PAGE_SIZE, filteredAssignments.length)}
            {" of "}
            {filteredAssignments.length}
          </p>

          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 transition hover:text-indigo-800"
          >
            <Filter size={14} />
            Clear filters
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3">
            <Loader2 size={28} className="animate-spin text-indigo-600" />
            <p className="text-sm text-slate-500">
              Loading subject assignments...
            </p>
          </div>
        ) : filteredAssignments.length === 0 ? (
          <EmptyState
            title={
              assignments.length === 0
                ? "No subject assignments yet"
                : "No matching assignments"
            }
            description={
              assignments.length === 0
                ? "Your subject assignment records will appear here after you create your first assignment."
                : "Try adjusting your search or filters to find the assignment you need."
            }
            icon={<BookOpen size={28} />}
          />
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Teacher</th>
                    <th className="px-6 py-4">Subject</th>
                    <th className="px-6 py-4">Class & Section</th>
                    <th className="px-6 py-4">Academic Year</th>
                    <th className="px-6 py-4">Assigned Date</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {paginatedAssignments.map((item) => (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xs font-bold text-indigo-700">
                            {(item.teacherName || "T")
                              .slice(0, 1)
                              .toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800">
                              {item.teacherName}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              {item.employeeId || "No employee ID"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-800">
                          {item.subjectName}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Code: {item.subjectCode}
                        </p>
                      </td>

                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-700">
                          {item.className}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Section {item.sectionName}
                        </p>
                      </td>

                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                          <CalendarDays size={13} />
                          {item.academicYear}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-500">
                        {formatDate(item.assignedAt)}
                      </td>

                      <td className="px-6 py-4">
                        <StatusBadge active={item.isActive} />
                      </td>

                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => toggleAssignment(item)}
                          disabled={updatingId === item.id}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                            item.isActive
                              ? "text-rose-600 hover:bg-rose-50"
                              : "text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {updatingId === item.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : item.isActive ? (
                            <XCircle size={14} />
                          ) : (
                            <CheckCircle2 size={14} />
                          )}
                          {item.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="grid grid-cols-1 gap-3 p-4 lg:hidden">
              {paginatedAssignments.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 font-bold text-indigo-700">
                        {(item.teacherName || "T")
                          .slice(0, 1)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {item.teacherName}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {item.employeeId || "No employee ID"}
                        </p>
                      </div>
                    </div>
                    <StatusBadge active={item.isActive} />
                  </div>

                  <div className="my-4 grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl bg-slate-50 p-3">
                    <InfoItem
                      label="Subject"
                      value={`${item.subjectName} (${item.subjectCode})`}
                    />
                    <InfoItem
                      label="Class & Section"
                      value={`${item.className} - ${item.sectionName}`}
                    />
                    <InfoItem label="Academic Year" value={item.academicYear} />
                    <InfoItem
                      label="Assigned Date"
                      value={formatDate(item.assignedAt)}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleAssignment(item)}
                    disabled={updatingId === item.id}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                      item.isActive
                        ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                        : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    {updatingId === item.id ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : item.isActive ? (
                      <XCircle size={16} />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    {item.isActive ? "Deactivate Assignment" : "Activate Assignment"}
                  </button>
                </article>
              ))}
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-slate-500">
                Page {safePage} of {totalPages}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((page) => Math.max(1, page - 1))
                  }
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                  Previous
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((page) =>
                      Math.min(totalPages, page + 1)
                    )
                  }
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
