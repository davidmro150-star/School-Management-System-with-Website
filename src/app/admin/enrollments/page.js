
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRightLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  GraduationCap,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";

const currentYear = new Date().getFullYear().toString();

const emptyForm = {
  studentId: "",
  classId: "",
  classSectionId: "",
  academicYear: currentYear,
  rollNumber: "",
};

function getStudentName(student) {
  return [student.firstName, student.lastName]
    .filter(Boolean)
    .join(" ") || "Unnamed student";
}

function getErrorMessage(error, fallback) {
  return error?.message || fallback;
}

export default function EnrollmentManagementPage() {
  const [enrollments, setEnrollments] = useState([]);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [academicYear, setAcademicYear] = useState(currentYear);
  const [showHistory, setShowHistory] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [action, setAction] = useState("enroll");
  const [form, setForm] = useState(emptyForm);

  const [studentSearch, setStudentSearch] = useState("");
  const [studentLoading, setStudentLoading] = useState(false);

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (academicYear.trim()) {
        params.set("academicYear", academicYear.trim());
      }

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (showHistory) {
        params.set("history", "true");
      }

      const response = await fetch(
        `/api/enrollments?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load enrollment records."
        );
      }

      setEnrollments(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load enrollment records."));
      setEnrollments([]);
    } finally {
      setLoading(false);
    }
  }, [academicYear, search, showHistory]);

  const loadClasses = useCallback(async () => {
    try {
      const response = await fetch("/api/academics/classes", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load classes.");
      }

      setClasses(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load classes."));
    }
  }, []);

  const searchStudents = useCallback(async (query) => {
    if (!query.trim()) {
      setStudents([]);
      return;
    }

    setStudentLoading(true);

    try {
      const params = new URLSearchParams({
        search: query.trim(),
        status: "active",
      });

      const response = await fetch(
        `/api/students?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to search students.");
      }

      const list = Array.isArray(result.data)
        ? result.data
        : Array.isArray(result.data?.students)
          ? result.data.students
          : [];

      setStudents(list);
    } catch (err) {
      setStudents([]);
      setError(getErrorMessage(err, "Unable to search students."));
    } finally {
      setStudentLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    if (!modalOpen || action !== "enroll") {
      return;
    }

    const timeout = setTimeout(() => {
      searchStudents(studentSearch);
    }, 350);

    return () => clearTimeout(timeout);
  }, [modalOpen, action, studentSearch, searchStudents]);

  const selectedClass = useMemo(
    () => classes.find((item) => item.id === form.classId),
    [classes, form.classId]
  );

  const availableSections = useMemo(
    () =>
      (selectedClass?.sections || []).filter(
        (section) => section.isActive
      ),
    [selectedClass]
  );

  const activeCount = enrollments.filter(
    (item) => item.isActive
  ).length;

  const historyCount = enrollments.filter(
    (item) => !item.isActive
  ).length;

  const uniqueStudents = new Set(
    enrollments.map((item) => item.studentId)
  ).size;

  function openModal(nextAction, enrollment = null) {
    setAction(nextAction);
    setError("");
    setSuccess("");
    setStudents([]);
    setStudentSearch("");

    if (enrollment) {
      const nextYear =
        nextAction === "promote"
          ? getNextAcademicYear(enrollment.academicYear)
          : enrollment.academicYear;

      const targetClass = classes.find((item) =>
        item.sections?.some(
          (section) => section.id === enrollment.classSectionId
        )
      );

      setForm({
        studentId: enrollment.studentId,
        classId: targetClass?.id || "",
        classSectionId:
          nextAction === "promote" ? "" : enrollment.classSectionId,
        academicYear: nextYear,
        rollNumber: enrollment.rollNumber || "",
      });
    } else {
      setForm(emptyForm);
    }

    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;

    setModalOpen(false);
    setForm(emptyForm);
    setStudents([]);
    setStudentSearch("");
  }

  function getNextAcademicYear(year) {
    if (year.includes("-")) {
      const [start, end] = year.split("-").map(Number);
      return `${end}-${end + 1}`;
    }

    return String(Number(year) + 1);
  }

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function submitEnrollment(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.studentId) {
      setError("Please select a student.");
      return;
    }

    if (!form.classSectionId) {
      setError("Please select a class and section.");
      return;
    }

    if (!form.academicYear.trim()) {
      setError("Please enter an academic year.");
      return;
    }

    if (!form.rollNumber.trim()) {
      setError("Please enter a roll number.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/enrollments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          studentId: form.studentId,
          classSectionId: form.classSectionId,
          academicYear: form.academicYear.trim(),
          rollNumber: form.rollNumber.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Enrollment operation failed."
        );
      }

      setSuccess(result.message || "Enrollment completed successfully.");
      setModalOpen(false);
      setForm(emptyForm);
      setStudents([]);
      setStudentSearch("");

      await loadEnrollments();
    } catch (err) {
      setError(getErrorMessage(err, "Enrollment operation failed."));
    } finally {
      setSaving(false);
    }
  }

  const actionTitle = {
    enroll: "Enroll Existing Student",
    transfer: "Transfer Student",
    promote: "Promote Student",
  }[action];

  return (
    <div className="space-y-6 pb-10">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600">
            <GraduationCap size={17} />
            Academic Management
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Enrollment &amp; Promotion
          </h1>

          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage student placement, section transfers, promotions and enrollment history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModal("enroll")}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus size={17} />
          Enroll Student
        </button>
      </div>

      {/* Feedback */}
      {error && !modalOpen && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <X size={17} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
          {success}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Records"
          value={enrollments.length}
          description="Records matching current filters"
          icon={BookOpen}
        />

        <SummaryCard
          title="Active Enrollments"
          value={activeCount}
          description="Currently active in selected year"
          icon={GraduationCap}
        />

        <SummaryCard
          title="Students"
          value={uniqueStudents}
          description="Unique students in this view"
          icon={Users}
        />

        <SummaryCard
          title="Previous Records"
          value={historyCount}
          description="Inactive enrollment records"
          icon={Clock3}
        />
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, admission number or roll..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:ring-indigo-950"
            />
          </div>

          <div className="relative">
            <select
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
              className="w-full min-w-40 appearance-none rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-4 pr-10 text-sm text-gray-700 outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
            >
              <option value="">All academic years</option>
              {Array.from({ length: 8 }, (_, index) => {
                const year = String(Number(currentYear) - index);

                return (
                  <option key={year} value={year}>
                    {year}
                  </option>
                );
              })}
            </select>

            <ChevronDown
              size={16}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700 dark:border-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={showHistory}
              onChange={(event) => setShowHistory(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            Include history
          </label>

          <button
            type="button"
            onClick={loadEnrollments}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* Enrollment table */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col gap-2 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
          <div>
            <h2 className="font-semibold text-gray-900 dark:text-white">
              Enrollment Records
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {showHistory
                ? "Active and previous enrollment records"
                : "Active student placements"}
            </p>
          </div>

          <span className="text-sm text-gray-500 dark:text-gray-400">
            {enrollments.length} records
          </span>
        </div>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-gray-500">
            <Loader2 size={20} className="animate-spin" />
            Loading enrollment records...
          </div>
        ) : enrollments.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
              <GraduationCap size={27} />
            </div>

            <h3 className="mt-4 font-semibold text-gray-900 dark:text-white">
              No enrollment records found
            </h3>

            <p className="mt-1 max-w-md text-sm text-gray-500 dark:text-gray-400">
              Try changing the academic year or search filters, or enroll an existing student.
            </p>

            <button
              type="button"
              onClick={() => openModal("enroll")}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus size={16} />
              Enroll Student
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800/70 dark:text-gray-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">Class / Section</th>
                  <th className="px-5 py-3 font-semibold">Roll</th>
                  <th className="px-5 py-3 font-semibold">Academic Year</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {enrollments.map((item) => (
                  <tr
                    key={item.enrollmentId}
                    className="transition hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
                  >
                    <td className="px-5 py-4">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {getStudentName(item)}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">
                        Admission: {item.admissionNumber || "—"}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="font-medium text-gray-800 dark:text-gray-200">
                        {item.className || "—"}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">
                        {item.sectionName || "—"}
                      </div>
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-700 dark:text-gray-300">
                      {item.rollNumber || "—"}
                    </td>

                    <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                      {item.academicYear}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          item.isActive
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                            : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                        }`}
                      >
                        {item.isActive ? "Active" : "Previous"}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      {item.isActive && (
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openModal("transfer", item)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-300"
                          >
                            <ArrowRightLeft size={14} />
                            Transfer
                          </button>

                          <button
                            type="button"
                            onClick={() => openModal("promote", item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                          >
                            <GraduationCap size={14} />
                            Promote
                          </button>
                        </div>
                      )}

                      {!item.isActive && (
                        <div className="text-right text-xs text-gray-400">
                          Historical record
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Enrollment modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  {actionTitle}
                </h2>

                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {action === "transfer"
                    ? "The previous enrollment will be preserved in history."
                    : action === "promote"
                      ? "A new enrollment will be created for the next academic year."
                      : "Select an existing student and assign an academic placement."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={submitEnrollment} className="space-y-5 p-6">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                  {error}
                </div>
              )}

              {action === "enroll" ? (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Find Student
                  </label>

                  <input
                    value={studentSearch}
                    onChange={(event) => setStudentSearch(event.target.value)}
                    placeholder="Search by name or admission number..."
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />

                  {studentLoading && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                      <Loader2 size={14} className="animate-spin" />
                      Searching students...
                    </div>
                  )}

                  {students.length > 0 && (
                    <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700">
                      {students.map((student) => (
                        <button
                          key={student.id}
                          type="button"
                          onClick={() => {
                            updateForm("studentId", student.id);
                            setStudentSearch(
                              `${getStudentName(student)} (${student.admissionNumber || "No admission number"})`
                            );
                            setStudents([]);
                          }}
                          className={`block w-full border-b border-gray-100 px-4 py-3 text-left last:border-0 hover:bg-indigo-50 dark:border-gray-800 dark:hover:bg-indigo-950/30 ${
                            form.studentId === student.id
                              ? "bg-indigo-50 dark:bg-indigo-950/30"
                              : ""
                          }`}
                        >
                          <div className="text-sm font-semibold text-gray-900 dark:text-white">
                            {getStudentName(student)}
                          </div>
                          <div className="mt-1 text-xs text-gray-500">
                            Admission: {student.admissionNumber || "—"}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {studentSearch.trim() &&
                    !studentLoading &&
                    students.length === 0 &&
                    !form.studentId && (
                      <p className="mt-2 text-xs text-gray-500">
                        No matching students found.
                      </p>
                    )}

                  {form.studentId && (
                    <p className="mt-2 text-xs font-medium text-emerald-600">
                      Student selected successfully.
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
                  <div className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Selected student
                  </div>
                  <div className="mt-1 font-semibold text-gray-900 dark:text-white">
                    {enrollments.find(
                      (item) => item.studentId === form.studentId
                    )
                      ? getStudentName(
                          enrollments.find(
                            (item) => item.studentId === form.studentId
                          )
                        )
                      : "Student"}
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Academic Year
                  </label>

                  <input
                    value={form.academicYear}
                    onChange={(event) =>
                      updateForm("academicYear", event.target.value)
                    }
                    readOnly={action !== "enroll"}
                    placeholder="2027"
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 read-only:cursor-not-allowed read-only:opacity-70 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Roll Number
                  </label>

                  <input
                    value={form.rollNumber}
                    onChange={(event) =>
                      updateForm("rollNumber", event.target.value)
                    }
                    placeholder="Enter roll number"
                    maxLength={30}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                  Class
                </label>

                <select
                  value={form.classId}
                  onChange={(event) => {
                    updateForm("classId", event.target.value);
                    updateForm("classSectionId", "");
                  }}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                >
                  <option value="">Select class</option>
                  {classes
                    .filter((item) => item.isActive)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                  Section / Group
                </label>

                <select
                  value={form.classSectionId}
                  onChange={(event) =>
                    updateForm("classSectionId", event.target.value)
                  }
                  disabled={!form.classId}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                >
                  <option value="">Select section or group</option>
                  {availableSections.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-5 sm:flex-row sm:justify-end dark:border-gray-800">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {saving
                    ? "Processing..."
                    : action === "transfer"
                      ? "Confirm Transfer"
                      : action === "promote"
                        ? "Confirm Promotion"
                        : "Create Enrollment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, value, description, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            {value}
          </p>
        </div>

        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
          <Icon size={21} />
        </div>
      </div>

      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
        {description}
      </p>
    </div>
  );
}
