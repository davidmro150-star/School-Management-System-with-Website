
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRightLeft,
  Archive,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  Loader2,
  RefreshCw,
  Search,
  Users,
  Pencil,
  RotateCcw,
  Eye,
  X,
} from "lucide-react";

const currentYear = new Date().getFullYear().toString();

function getStudentName(student) {
  return [student.firstName, student.lastName]
    .filter(Boolean)
    .join(" ") || "Unnamed student";
}

function getNextAcademicYear(year) {
  if (year.includes("-")) {
    const [, end] = year.split("-").map(Number);
    return `${end}-${end + 1}`;
  }

  return String(Number(year) + 1);
}

function getErrorMessage(error, fallback) {
  return error?.message || fallback;
}

export default function EnrollmentManagementPage() {
  const [classes, setClasses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);

  const [academicYear, setAcademicYear] = useState(currentYear);
  const [search, setSearch] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [action, setAction] = useState("edit");
  const [selectedEnrollment, setSelectedEnrollment] = useState(null);

  const [form, setForm] = useState({
    rollNumber: "",
    classId: "",
    classSectionId: "",
    academicYear: "",
  });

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

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (academicYear) {
        params.set("academicYear", academicYear);
      }

      if (selectedSectionId) {
        params.set("classSectionId", selectedSectionId);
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
      setEnrollments([]);
      setError(getErrorMessage(err, "Unable to load enrollment records."));
    } finally {
      setLoading(false);
    }
  }, [academicYear, selectedSectionId, search, showHistory]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  const activeEnrollments = useMemo(
    () => enrollments.filter((item) => item.isActive),
    [enrollments]
  );

  const historyCount = enrollments.filter(
    (item) => !item.isActive
  ).length;

  const uniqueStudents = new Set(
    enrollments.map((item) => item.studentId)
  ).size;

  const selectedClass = classes.find(
    (item) => item.id === selectedClassId
  );

  const selectedSection = selectedClass?.sections?.find(
    (item) => item.id === selectedSectionId
  );

  const visibleClasses = useMemo(
    () => classes.filter((item) => item.isActive),
    [classes]
  );

  const selectedClassSections = useMemo(
    () =>
      (selectedClass?.sections || []).filter(
        (section) => section.isActive
      ),
    [selectedClass]
  );

  const sectionCounts = useMemo(() => {
    const counts = {};

    for (const item of enrollments) {
      if (item.isActive) {
        counts[item.classSectionId] =
          (counts[item.classSectionId] || 0) + 1;
      }
    }

    return counts;
  }, [enrollments]);

  function selectClass(classId) {
    setSelectedClassId(classId);
    setSelectedSectionId("");
    setSuccess("");
    setError("");
  }

  function selectSection(sectionId) {
    setSelectedSectionId(sectionId);
    setSuccess("");
    setError("");
  }

  function goBackToClasses() {
    setSelectedClassId("");
    setSelectedSectionId("");
  }

  function goBackToSections() {
    setSelectedSectionId("");
  }

  function openModal(nextAction, enrollment) {
    setError("");
    setSuccess("");
    setAction(nextAction);
    setSelectedEnrollment(enrollment);

    const targetClass = classes.find((item) =>
      item.sections?.some(
        (section) => section.id === enrollment.classSectionId
      )
    );

    const nextYear =
      nextAction === "promote"
        ? getNextAcademicYear(enrollment.academicYear)
        : enrollment.academicYear;

    setForm({
      rollNumber: enrollment.rollNumber || "",
      classId: targetClass?.id || "",
      classSectionId:
        nextAction === "promote" ? "" : enrollment.classSectionId,
      academicYear: nextYear,
    });

    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;

    setModalOpen(false);
    setSelectedEnrollment(null);
    setForm({
      rollNumber: "",
      classId: "",
      classSectionId: "",
      academicYear: "",
    });
  }

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  const availableSections = useMemo(
    () =>
      (classes.find((item) => item.id === form.classId)?.sections || [])
        .filter((section) => section.isActive),
    [classes, form.classId]
  );

  async function submitAction(event) {
    event.preventDefault();

    if (!selectedEnrollment) return;

    setError("");
    setSuccess("");

    if (action === "edit") {
      if (!form.rollNumber.trim()) {
        setError("Please enter a roll number.");
        return;
      }
    } else {
      if (!form.classSectionId) {
        setError("Please select a target class and section.");
        return;
      }

      if (!form.academicYear.trim()) {
        setError("Academic year is required.");
        return;
      }
    }

    setSaving(true);

    try {
      let response;

      if (action === "edit") {
        response = await fetch("/api/enrollments", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "edit",
            enrollmentId: selectedEnrollment.enrollmentId,
            rollNumber: form.rollNumber.trim(),
          }),
        });
      } else {
        response = await fetch("/api/enrollments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            studentId: selectedEnrollment.studentId,
            classSectionId: form.classSectionId,
            academicYear: form.academicYear.trim(),
            rollNumber: form.rollNumber.trim(),
          }),
        });
      }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Operation failed.");
      }

      setSuccess(result.message || "Operation completed successfully.");
      setModalOpen(false);
      setSelectedEnrollment(null);

      await loadEnrollments();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to complete this operation."));
    } finally {
      setSaving(false);
    }
  }

  async function archiveEnrollment(enrollment) {
    const confirmed = window.confirm(
      `Archive the enrollment for ${getStudentName(enrollment)}?\n\nThe academic record will be preserved. This is not permanent deletion.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/enrollments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "archive",
          enrollmentId: enrollment.enrollmentId,
          reason: "Archived by administrator",
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to archive enrollment.");
      }

      setSuccess(result.message || "Enrollment archived successfully.");
      await loadEnrollments();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to archive enrollment."));
    }
  }

  async function restoreEnrollment(enrollment) {
    const confirmed = window.confirm(
      `Restore the archived enrollment for ${getStudentName(enrollment)}?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/enrollments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "restore",
          enrollmentId: enrollment.enrollmentId,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to restore enrollment.");
      }

      setSuccess(result.message || "Enrollment restored successfully.");
      await loadEnrollments();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to restore enrollment."));
    }
  }

  const actionTitle = {
    edit: "Edit Enrollment",
    transfer: "Transfer Student",
    promote: "Promote Student",
  }[action];

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-400">
            <GraduationCap size={17} />
            Academic Management
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Enrollment &amp; Promotion
          </h1>

          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage class-wise student placements, transfers, promotions and enrollment history.
          </p>
        </div>

        <button
          type="button"
          onClick={loadEnrollments}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Feedback */}
      {error && (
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

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Records"
          value={enrollments.length}
          description="Records matching selected filters"
          icon={BookOpen}
        />

        <SummaryCard
          title="Active Enrollments"
          value={activeEnrollments.length}
          description="Currently active placements"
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
          icon={Archive}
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
              placeholder="Search student name, admission number or roll..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:ring-indigo-950"
            />
          </div>

          <select
            value={academicYear}
            onChange={(event) => {
              setAcademicYear(event.target.value);
              setSelectedClassId("");
              setSelectedSectionId("");
            }}
            className="min-w-40 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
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

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700 dark:border-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={showHistory}
              onChange={(event) => {
                setShowHistory(event.target.checked);
                setSelectedClassId("");
                setSelectedSectionId("");
              }}
              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            Include history
          </label>
        </div>
      </div>

      {/* Class selection */}
      {!selectedClassId && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Select a Class
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Choose a class to view its sections or groups and student counts.
            </p>
          </div>

          {loading ? (
            <LoadingState />
          ) : visibleClasses.length === 0 ? (
            <EmptyState
              title="No classes available"
              description="Create or activate classes in Classes & Sections management."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleClasses.map((item) => {
                const sectionIds = (item.sections || [])
                  .filter((section) => section.isActive)
                  .map((section) => section.id);

                const studentCount = sectionIds.reduce(
                  (total, id) => total + (sectionCounts[id] || 0),
                  0
                );

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectClass(item.id)}
                    className="group rounded-2xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-indigo-700"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                        <GraduationCap size={24} />
                      </div>

                      <ChevronRight
                        size={20}
                        className="text-gray-400 transition group-hover:translate-x-1 group-hover:text-indigo-600"
                      />
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-gray-900 dark:text-white">
                      {item.name}
                    </h3>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
                      <span>
                        {(item.sections || []).filter((section) => section.isActive).length} sections/groups
                      </span>
                      <span className="h-1 w-1 rounded-full bg-gray-300" />
                      <span>{studentCount} students</span>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-sm font-semibold text-indigo-600 dark:border-gray-800 dark:text-indigo-400">
                      View sections
                      <ChevronRight size={16} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Section selection */}
      {selectedClassId && !selectedSectionId && (
        <section className="space-y-4">
          <Breadcrumb
            items={[
              { label: "All Classes", onClick: goBackToClasses },
              { label: selectedClass?.name || "Class" },
            ]}
          />

          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              {selectedClass?.name} — Sections / Groups
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Select a section or group to see its enrolled students.
            </p>
          </div>

          {selectedClassSections.length === 0 ? (
            <EmptyState
              title="No active sections or groups"
              description="Add or activate sections in Classes & Sections management."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {selectedClassSections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => selectSection(section.id)}
                  className="group rounded-2xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-indigo-700"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                      <Users size={21} />
                    </div>

                    <ChevronRight
                      size={19}
                      className="text-gray-400 group-hover:text-indigo-600"
                    />
                  </div>

                  <h3 className="mt-4 text-lg font-bold text-gray-900 dark:text-white">
                    {section.name}
                  </h3>

                  <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                    {sectionCounts[section.id] || 0} active students
                  </p>

                  <div className="mt-4 border-t border-gray-100 pt-3 text-sm font-semibold text-indigo-600 dark:border-gray-800 dark:text-indigo-400">
                    View student list
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Student list */}
      {selectedSectionId && (
        <section className="space-y-4">
          <Breadcrumb
            items={[
              { label: "All Classes", onClick: goBackToClasses },
              { label: selectedClass?.name || "Class", onClick: goBackToSections },
              { label: selectedSection?.name || "Section" },
            ]}
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                {selectedClass?.name} — {selectedSection?.name}
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Student placements for academic year {academicYear || "all years"}.
              </p>
            </div>

            <span className="w-fit rounded-full bg-indigo-50 px-3 py-1.5 text-sm font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
              {enrollments.length} records
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
            {loading ? (
              <LoadingState />
            ) : enrollments.length === 0 ? (
              <EmptyState
                title="No students found in this section"
                description="Try another academic year or change the search filter."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-800/70 dark:text-gray-400">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Student</th>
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
                        className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40"
                      >
                        <td className="px-5 py-4">
                          <div className="font-semibold text-gray-900 dark:text-white">
                            {getStudentName(item)}
                          </div>
                          <div className="mt-1 text-xs text-gray-500">
                            Admission: {item.admissionNumber || "—"}
                          </div>
                        </td>

                        <td className="px-5 py-4 font-semibold text-gray-700 dark:text-gray-300">
                          {item.rollNumber || "—"}
                        </td>

                        <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                          {item.academicYear}
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge item={item} />
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-wrap justify-end gap-2">
                            <Link
                              href={`/admin/students/${item.studentId}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                            >
                              <Eye size={14} />
                              View
                            </Link>

                            {item.isActive && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openModal("edit", item)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-semibold text-gray-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-indigo-950/30"
                                >
                                  <Pencil size={14} />
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openModal("transfer", item)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-semibold text-gray-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-blue-950/30"
                                >
                                  <ArrowRightLeft size={14} />
                                  Transfer
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openModal("promote", item)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                                >
                                  <GraduationCap size={14} />
                                  Promote
                                </button>

                                <button
                                  type="button"
                                  onClick={() => archiveEnrollment(item)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
                                >
                                  <Archive size={14} />
                                  Delete
                                </button>
                              </>
                            )}

                            {!item.isActive && item.archivedAt && (
                              <button
                                type="button"
                                onClick={() => restoreEnrollment(item)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                              >
                                <RotateCcw size={14} />
                                Restore
                              </button>
                            )}

                            {!item.isActive && !item.archivedAt && (
                              <span className="px-2 py-2 text-xs text-gray-400">
                                Previous record
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Edit / Transfer / Promote modal */}
      {modalOpen && selectedEnrollment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
              <div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  {actionTitle}
                </h2>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {action === "edit"
                    ? "Update this student's enrollment roll number."
                    : action === "transfer"
                      ? "The previous placement will be preserved in enrollment history."
                      : "Create a new placement for the next academic year. Previous records will remain unchanged."}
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

            <form onSubmit={submitAction} className="space-y-5 p-6">
              <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
                <div className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Selected student
                </div>
                <div className="mt-1 font-semibold text-gray-900 dark:text-white">
                  {getStudentName(selectedEnrollment)}
                </div>
                <div className="mt-1 text-xs text-gray-500">
                  Admission: {selectedEnrollment.admissionNumber || "—"}
                </div>
                <div className="mt-1 text-xs text-gray-500">
                  Current placement: {selectedEnrollment.className} / {selectedEnrollment.sectionName}
                </div>
              </div>

              {action !== "edit" && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                    Academic Year
                  </label>
                  <input
                    value={form.academicYear}
                    readOnly
                    className="w-full rounded-xl border border-gray-200 bg-gray-100 px-4 py-3 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                  />
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                  Roll Number
                </label>
                <input
                  value={form.rollNumber}
                  onChange={(event) =>
                    updateForm("rollNumber", event.target.value)
                  }
                  maxLength={30}
                  placeholder="Enter roll number"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>

              {action !== "edit" && (
                <>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
                      Target Class
                    </label>
                    <select
                      value={form.classId}
                      onChange={(event) => {
                        updateForm("classId", event.target.value);
                        updateForm("classSectionId", "");
                      }}
                      className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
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
                      Target Section / Group
                    </label>
                    <select
                      value={form.classSectionId}
                      onChange={(event) =>
                        updateForm("classSectionId", event.target.value)
                      }
                      disabled={!form.classId}
                      className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none focus:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    >
                      <option value="">Select section or group</option>
                      {availableSections.map((section) => (
                        <option key={section.id} value={section.id}>
                          {section.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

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
                    : action === "edit"
                      ? "Save Changes"
                      : action === "transfer"
                        ? "Confirm Transfer"
                        : "Confirm Promotion"}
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

function Breadcrumb({ items }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {items.map((item, index) => (
        <div key={`${item.label}-${index}`} className="flex items-center gap-2">
          {index > 0 && (
            <ChevronRight size={15} className="text-gray-400" />
          )}
          {item.onClick ? (
            <button
              type="button"
              onClick={item.onClick}
              className="font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              {item.label}
            </button>
          ) : (
            <span className="font-semibold text-gray-900 dark:text-white">
              {item.label}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function StatusBadge({ item }) {
  if (item.isActive) {
    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
        Active
      </span>
    );
  }

  if (item.archivedAt) {
    return (
      <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
        Archived
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-400">
      Previous
    </span>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-gray-500">
      <Loader2 size={20} className="animate-spin" />
      Loading enrollment records...
    </div>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center px-5 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
        <Users size={23} />
      </div>
      <h3 className="mt-4 font-semibold text-gray-900 dark:text-white">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-sm text-gray-500 dark:text-gray-400">
        {description}
      </p>
    </div>
  );
}
