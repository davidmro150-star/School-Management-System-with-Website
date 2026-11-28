
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Users,
  X,
} from "lucide-react";

const PAGE_SIZE = 10;

function StatCard({ title, value, description, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ active }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        active
          ? "bg-emerald-50 text-emerald-700"
          : "bg-slate-100 text-slate-600"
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

function TeacherAvatar({ name }) {
  const initials = (name || "T")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
      {initials}
    </div>
  );
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function TeacherAssignmentsPage() {
  const [assignments, setAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [sections, setSections] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    teacherUserId: "",
    classSectionId: "",
    academicYear: String(new Date().getFullYear()),
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [assignmentResponse, optionsResponse] = await Promise.all([
        fetch("/api/teacher-assignments", {
          cache: "no-store",
        }),
        fetch("/api/teacher-assignments/options", {
          cache: "no-store",
        }),
      ]);

      const [assignmentResult, optionsResult] = await Promise.all([
        assignmentResponse.json(),
        optionsResponse.json(),
      ]);

      if (!assignmentResponse.ok || !assignmentResult.success) {
        throw new Error(
          assignmentResult.message || "Failed to load assignments."
        );
      }

      if (!optionsResponse.ok || !optionsResult.success) {
        throw new Error(
          optionsResult.message || "Failed to load teachers and sections."
        );
      }

      setAssignments(assignmentResult.data || []);
      setTeachers(optionsResult.data?.teachers || []);
      setSections(optionsResult.data?.sections || []);
    } catch (err) {
      setError(err.message || "Something went wrong while loading data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredAssignments = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return assignments.filter((assignment) => {
      const searchableText = [
        assignment.teacherName,
        assignment.teacherEmail,
        assignment.employeeId,
        assignment.className,
        assignment.sectionName,
        assignment.academicYear,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !normalizedSearch || searchableText.includes(normalizedSearch);

      const matchesYear =
        !yearFilter || assignment.academicYear === yearFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && assignment.isActive) ||
        (statusFilter === "inactive" && !assignment.isActive);

      return matchesSearch && matchesYear && matchesStatus;
    });
  }, [assignments, search, yearFilter, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAssignments.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedAssignments = filteredAssignments.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const activeCount = assignments.filter((item) => item.isActive).length;
  const inactiveCount = assignments.length - activeCount;

  const academicYears = [
    ...new Set(assignments.map((item) => item.academicYear)),
  ].sort((a, b) => b.localeCompare(a));

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (
      !form.teacherUserId ||
      !form.classSectionId ||
      !form.academicYear.trim()
    ) {
      setError("Please complete all assignment fields.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/teacher-assignments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          teacherUserId: form.teacherUserId,
          classSectionId: form.classSectionId,
          academicYear: form.academicYear.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to assign teacher.");
      }

      setMessage(result.message || "Teacher assigned successfully.");

      setForm({
        teacherUserId: "",
        classSectionId: "",
        academicYear: String(new Date().getFullYear()),
      });

      setShowForm(false);

      await loadData();
    } catch (err) {
      setError(err.message || "Failed to assign teacher.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAssignment(assignment) {
    const nextStatus = !assignment.isActive;

    const confirmed = window.confirm(
      nextStatus
        ? "Are you sure you want to activate this teacher assignment?"
        : "Are you sure you want to deactivate this teacher assignment?"
    );

    if (!confirmed) return;

    setBusyId(assignment.id);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/teacher-assignments", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          assignmentId: assignment.id,
          isActive: nextStatus,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to update assignment."
        );
      }

      setMessage(result.message || "Assignment status updated.");

      await loadData();
    } catch (err) {
      setError(err.message || "Failed to update assignment.");
    } finally {
      setBusyId(null);
    }
  }

  function clearFilters() {
    setSearch("");
    setYearFilter("");
    setStatusFilter("all");
    setPage(1);
  }

  return (
    <div className="min-h-full bg-slate-50/70">
      <div className="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
              <span>Administration</span>
              <span>/</span>
              <span className="font-medium text-slate-700">
                Teacher Class Assignments
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Teacher Class Assignments
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Assign teachers to class sections and manage their academic-year responsibilities.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => {
                setShowForm((previous) => !previous);
                setError("");
                setMessage("");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              {showForm ? <X size={17} /> : <Plus size={17} />}
              {showForm ? "Close Form" : "Assign Teacher"}
            </button>
          </div>
        </div>

        {/* Feedback */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {message && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <p>{message}</p>
          </div>
        )}

        {/* Statistics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title="Total Assignments"
            value={assignments.length}
            description="All recorded teacher assignments"
            icon={ClipboardList}
          />
          <StatCard
            title="Active Assignments"
            value={activeCount}
            description="Currently active responsibilities"
            icon={CheckCircle2}
          />
          <StatCard
            title="Inactive Assignments"
            value={inactiveCount}
            description="Deactivated assignments"
            icon={ShieldCheck}
          />
        </div>

        {/* Assignment Form */}
        {showForm && (
          <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
            <div className="border-b border-slate-100 bg-blue-50/50 px-5 py-4 sm:px-6">
              <h2 className="font-bold text-slate-900">
                Create Teacher Assignment
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select a teacher, class section, and academic year.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Select Teacher <span className="text-red-500">*</span>
                  </label>

                  <select
                    value={form.teacherUserId}
                    onChange={(event) =>
                      updateForm("teacherUserId", event.target.value)
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                  >
                    <option value="">Choose a teacher</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.userId} value={teacher.userId}>
                        {teacher.name} — {teacher.employeeId}
                      </option>
                    ))}
                  </select>

                  {teachers.length === 0 && (
                    <p className="mt-2 text-xs text-amber-600">
                      No active teachers are available.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Class & Section <span className="text-red-500">*</span>
                  </label>

                  <select
                    value={form.classSectionId}
                    onChange={(event) =>
                      updateForm("classSectionId", event.target.value)
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                  >
                    <option value="">Choose a class section</option>
                    {sections.map((section) => (
                      <option key={section.id} value={section.id}>
                        Class {section.className} — {section.name}
                      </option>
                    ))}
                  </select>

                  {sections.length === 0 && (
                    <p className="mt-2 text-xs text-amber-600">
                      No active class sections are available.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Academic Year <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    value={form.academicYear}
                    onChange={(event) =>
                      updateForm("academicYear", event.target.value)
                    }
                    maxLength={20}
                    placeholder="e.g. 2026"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || teachers.length === 0 || sections.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Assigning...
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
          </div>
        )}

        {/* Filters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search teacher, employee ID, class, section..."
                className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
              />
            </div>

            <select
              value={yearFilter}
              onChange={(event) => {
                setYearFilter(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            >
              <option value="">All academic years</option>
              {academicYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <button
              type="button"
              onClick={clearFilters}
              className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              Clear filters
            </button>
          </div>
        </div>

        {/* Assignment List */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="font-bold text-slate-900">
                Assignment Records
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {filteredAssignments.length} matching assignment(s)
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Users size={15} />
              {teachers.length} active teachers available
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 size={30} className="animate-spin text-blue-600" />
              <p className="text-sm">Loading assignments...</p>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
              <div className="mb-4 rounded-2xl bg-slate-100 p-4 text-slate-400">
                <BookOpen size={30} />
              </div>
              <h3 className="font-semibold text-slate-900">
                No assignments found
              </h3>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                There are no matching teacher assignments. Create a new assignment or adjust your filters.
              </p>
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={16} />
                Assign Teacher
              </button>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[950px] text-left">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Teacher</th>
                      <th className="px-6 py-4 font-semibold">Class & Section</th>
                      <th className="px-6 py-4 font-semibold">Academic Year</th>
                      <th className="px-6 py-4 font-semibold">Assigned Date</th>
                      <th className="px-6 py-4 font-semibold">Status</th>
                      <th className="px-6 py-4 text-right font-semibold">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {paginatedAssignments.map((assignment) => (
                      <tr
                        key={assignment.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <TeacherAvatar name={assignment.teacherName} />
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {assignment.teacherName}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {assignment.employeeId || "No employee ID"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <p className="text-sm font-semibold text-slate-800">
                            Class {assignment.className}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Section {assignment.sectionName}
                          </p>
                        </td>

                        <td className="px-6 py-4 text-sm font-medium text-slate-700">
                          {assignment.academicYear}
                        </td>

                        <td className="px-6 py-4 text-sm text-slate-600">
                          {formatDate(assignment.assignedAt)}
                        </td>

                        <td className="px-6 py-4">
                          <StatusBadge active={assignment.isActive} />
                        </td>

                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            disabled={busyId === assignment.id}
                            onClick={() => toggleAssignment(assignment)}
                            className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                              assignment.isActive
                                ? "bg-amber-50 text-amber-700 hover:bg-amber-100"
                                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                          >
                            {busyId === assignment.id ? (
                              <Loader2 size={15} className="animate-spin" />
                            ) : assignment.isActive ? (
                              <ToggleRight size={16} />
                            ) : (
                              <ToggleLeft size={16} />
                            )}
                            {assignment.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-3 p-4 md:hidden">
                {paginatedAssignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <TeacherAvatar name={assignment.teacherName} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {assignment.teacherName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {assignment.employeeId || "No employee ID"}
                          </p>
                        </div>
                      </div>
                      <StatusBadge active={assignment.isActive} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                      <div>
                        <p className="text-xs text-slate-500">Class & Section</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          Class {assignment.className} — {assignment.sectionName}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Academic Year</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {assignment.academicYear}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-xs text-slate-500">Assigned Date</p>
                        <p className="mt-1 text-sm text-slate-700">
                          {formatDate(assignment.assignedAt)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === assignment.id}
                      onClick={() => toggleAssignment(assignment)}
                      className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold disabled:opacity-50 ${
                        assignment.isActive
                          ? "bg-amber-50 text-amber-700 hover:bg-amber-100"
                          : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      {busyId === assignment.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : assignment.isActive ? (
                        <ToggleRight size={17} />
                      ) : (
                        <ToggleLeft size={17} />
                      )}
                      {assignment.isActive ? "Deactivate Assignment" : "Activate Assignment"}
                    </button>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-500">
                  Showing{" "}
                  <span className="font-semibold text-slate-700">
                    {(currentPage - 1) * PAGE_SIZE + 1}
                  </span>
                  {" "}to{" "}
                  <span className="font-semibold text-slate-700">
                    {Math.min(currentPage * PAGE_SIZE, filteredAssignments.length)}
                  </span>
                  {" "}of{" "}
                  <span className="font-semibold text-slate-700">
                    {filteredAssignments.length}
                  </span>
                  {" "}assignments
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((previous) => Math.max(1, previous - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={16} />
                    Previous
                  </button>

                  <span className="px-2 text-sm font-medium text-slate-600">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() =>
                      setPage((previous) => Math.min(totalPages, previous + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
