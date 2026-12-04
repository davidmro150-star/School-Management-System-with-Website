
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Save,
  Send,
  AlertCircle,
  Users,
  BookOpen,
} from "lucide-react";

function formatDate(value) {
  if (!value) return "—";

  return new Date(
    `${String(value).slice(0, 10)}T00:00:00`
  ).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStudentName(student) {
  return [student.firstName, student.lastName]
    .filter(Boolean)
    .join(" ");
}

function isBlank(value) {
  return (
    value === "" ||
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "")
  );
}

function validateMark(value, component) {
  if (isBlank(value)) {
    return null;
  }

  const numericValue = Number(value);

  if (
    !Number.isSafeInteger(numericValue) ||
    numericValue < 0 ||
    numericValue > Number(component.fullMarks)
  ) {
    return `Marks for ${component.name} must be a whole number between 0 and ${component.fullMarks}.`;
  }

  return null;
}

export default function MarksEntryClient({
  examinationId,
  scheduleId,
}) {
  const [data, setData] = useState(null);
  const [marks, setMarks] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const apiUrl = useMemo(
    () =>
      `/api/examinations/${encodeURIComponent(
        examinationId
      )}/schedules/${encodeURIComponent(scheduleId)}/marks`,
    [examinationId, scheduleId]
  );

  // =====================================================
  // LOAD MARKS REGISTER
  // =====================================================

  const loadRegister = useCallback(
    async ({ preserveSuccess = false } = {}) => {
      try {
        setLoading(true);
        setError("");

        if (!preserveSuccess) {
          setSuccess("");
        }

        const response = await fetch(apiUrl, {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load marks register."
          );
        }

        const register = result.data;

        setData(register);

        const initialMarks = {};

        for (const student of register.students || []) {
          initialMarks[student.enrollmentId] = {
            componentMarks: Object.fromEntries(
              (register.components || []).map((component) => [
                component.id,
                student.marks?.[component.id] ?? "",
              ])
            ),

            remarks: student.remarks || "",

            status: student.marksStatus || "draft",
          };
        }

        setMarks(initialMarks);

        return true;
      } catch (err) {
        setError(
          err.message || "Unable to load marks register."
        );

        return false;
      } finally {
        setLoading(false);
      }
    },
    [apiUrl]
  );

  useEffect(() => {
    loadRegister();
  }, [loadRegister]);

  // =====================================================
  // UPDATE STUDENT MARKS
  // =====================================================

  function updateComponentMark(
    enrollmentId,
    componentId,
    value
  ) {
    setMarks((previous) => ({
      ...previous,

      [enrollmentId]: {
        ...previous[enrollmentId],

        componentMarks: {
          ...previous[enrollmentId]?.componentMarks,
          [componentId]: value,
        },
      },
    }));

    setError("");
    setSuccess("");
  }

  function updateRemarks(enrollmentId, value) {
    setMarks((previous) => ({
      ...previous,

      [enrollmentId]: {
        ...previous[enrollmentId],
        remarks: value,
      },
    }));

    setError("");
    setSuccess("");
  }

  // =====================================================
  // EDITABLE STUDENTS
  // =====================================================

  const editableStudents = useMemo(() => {
    if (!data) return [];

    return data.students.filter(
      (student) =>
        !["submitted", "approved"].includes(
          student.marksStatus
        )
    );
  }, [data]);

  // =====================================================
  // MARKS PROGRESS
  // =====================================================

  const totalEntered = useMemo(() => {
    if (!data) return 0;

    return data.students.filter((student) => {
      const row = marks[student.enrollmentId];

      return data.components.some((component) => {
        const value =
          row?.componentMarks?.[component.id];

        return !isBlank(value);
      });
    }).length;
  }, [data, marks]);

  const calculateTotal = (enrollmentId) => {
    const row = marks[enrollmentId];

    if (!row || !data) return 0;

    return data.components.reduce((total, component) => {
      const value =
        row.componentMarks?.[component.id];

      if (isBlank(value)) {
        return total;
      }

      const numericValue = Number(value);

      return Number.isFinite(numericValue)
        ? total + numericValue
        : total;
    }, 0);
  };

  const isStudentEditable = (student) => {
    return (
      data?.canEdit &&
      !["submitted", "approved"].includes(
        student.marksStatus
      )
    );
  };

  // =====================================================
  // FRONTEND VALIDATION
  // =====================================================

  function validateMarks(action) {
    if (!data || !data.components.length) {
      return "No marks components are configured for this subject.";
    }

    for (const student of editableStudents) {
      const row = marks[student.enrollmentId];

      for (const component of data.components) {
        const value =
          row?.componentMarks?.[component.id];

        if (action === "submit" && isBlank(value)) {
          return `Complete all components for ${getStudentName(
            student
          )} before submitting. Missing: ${component.name}.`;
        }

        const validationError = validateMark(
          value,
          component
        );

        if (validationError) {
          return `${getStudentName(student)}: ${validationError}`;
        }
      }

      const remarks = row?.remarks || "";

      if (remarks.length > 2000) {
        return `Remarks for ${getStudentName(
          student
        )} cannot exceed 2,000 characters.`;
      }
    }

    return "";
  }

  // =====================================================
  // SAVE OR SUBMIT MARKS
  // =====================================================

  async function saveMarks(action) {
    if (!data || saving || !data.canEdit) {
      return;
    }

    if (editableStudents.length === 0) {
      setError("There are no editable student marks to save.");
      return;
    }

    const validationError = validateMarks(action);

    if (validationError) {
      setError(validationError);
      setSuccess("");
      return;
    }

    if (action === "submit") {
      const confirmed = window.confirm(
        "Submit marks for all currently editable students? Submitted marks cannot be edited."
      );

      if (!confirmed) {
        return;
      }
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        action,

        marks: editableStudents.map((student) => {
          const row = marks[student.enrollmentId];

          return {
            studentEnrollmentId: student.enrollmentId,

            componentMarks: row?.componentMarks || {},

            remarks: row?.remarks || "",
          };
        }),
      };

      const response = await fetch(apiUrl, {
        method: "PUT",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save marks."
        );
      }

      // Reload the latest register without clearing the
      // success message during the refresh.
      const refreshed = await loadRegister({
        preserveSuccess: true,
      });

      if (refreshed) {
        setSuccess(
          result.message ||
            (action === "submit"
              ? "Marks submitted successfully."
              : "Marks saved successfully.")
        );
      }
    } catch (err) {
      setError(err.message || "Unable to save marks.");
      setSuccess("");
    } finally {
      setSaving(false);
    }
  }

  // =====================================================
  // LOADING STATE
  // =====================================================

  if (loading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <Loader2 className="animate-spin" size={20} />
          Loading marks register...
        </div>
      </div>
    );
  }

  // =====================================================
  // ERROR STATE
  // =====================================================

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link
          href={`/admin/examinations/${examinationId}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700"
        >
          <ArrowLeft size={16} />
          Back to Examination
        </Link>

        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error}
        </div>

        <button
          type="button"
          onClick={() => loadRegister()}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const {
    examination,
    schedule,
    class: classInfo,
    subject,
    components,
    students,
    summary,
  } = data;

  // =====================================================
  // PAGE
  // =====================================================

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 pb-10">
      {/* PAGE HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href={`/admin/examinations/${examinationId}`}
            className="mb-3 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-blue-700"
          >
            <ArrowLeft size={15} />
            Back to Examination
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Marks Entry
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Enter and manage student marks for this examination subject.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => saveMarks("save")}
            disabled={
              saving ||
              !data.canEdit ||
              editableStudents.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}

            Save Draft
          </button>

          <button
            type="button"
            onClick={() => saveMarks("submit")}
            disabled={
              saving ||
              !data.canEdit ||
              editableStudents.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}

            Submit Marks
          </button>
        </div>
      </div>

      {/* EXAMINATION INFORMATION */}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InfoCard
          label="Examination"
          value={examination.name}
          icon={<ClipboardList size={18} />}
        />

        <InfoCard
          label="Class / Section"
          value={`${classInfo.name} - ${classInfo.sectionName}`}
          icon={<Users size={18} />}
        />

        <InfoCard
          label="Subject"
          value={subject.name}
          icon={<BookOpen size={18} />}
        />

        <InfoCard
          label="Examination Date"
          value={formatDate(schedule.examDate)}
          icon={<CheckCircle2 size={18} />}
        />
      </section>

      {/* SUMMARY */}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          label="Total Students"
          value={summary.totalStudents}
        />

        <SummaryCard
          label="Marks Started"
          value={totalEntered}
        />

        <SummaryCard
          label="Submitted"
          value={summary.submitted}
        />

        <SummaryCard
          label="Approved"
          value={summary.approved}
        />
      </section>

      {/* FEEDBACK */}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle
            size={17}
            className="mt-0.5 shrink-0"
          />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2
            size={17}
            className="mt-0.5 shrink-0"
          />
          <span>{success}</span>
        </div>
      )}

      {!data.canEdit && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This examination or schedule is locked. Marks are available in read-only mode.
        </div>
      )}

      {/* MARKS TABLE */}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Student Marks Register
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Academic year {examination.academicYear} ·{" "}
              {components.length} mark components
            </p>
          </div>

          <div className="text-xs font-semibold text-slate-500">
            {editableStudents.length} editable students
          </div>
        </div>

        {components.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <ClipboardList
              size={32}
              className="mx-auto mb-3 text-slate-300"
            />

            <h3 className="font-semibold text-slate-800">
              No mark components configured
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Configure components for this subject from the examination details page first.
            </p>

            <Link
              href={`/admin/examinations/${examinationId}`}
              className="mt-4 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Configure Components
            </Link>
          </div>
        ) : students.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Users
              size={32}
              className="mx-auto mb-3 text-slate-300"
            />

            <h3 className="font-semibold text-slate-800">
              No active students found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              There are no active enrollments for this class section and academic year.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <th className="sticky left-0 z-20 min-w-[230px] border-b border-r border-slate-200 bg-slate-50 px-4 py-3">
                    Student
                  </th>

                  <th className="min-w-[90px] border-b border-r border-slate-200 px-3 py-3">
                    Roll
                  </th>

                  {components.map((component) => (
                    <th
                      key={component.id}
                      className="min-w-[125px] border-b border-r border-slate-200 px-3 py-3 text-center"
                    >
                      <div className="text-slate-700">
                        {component.name}
                      </div>

                      <div className="mt-1 text-[10px] font-medium normal-case tracking-normal text-slate-400">
                        Full: {component.fullMarks} · Pass:{" "}
                        {component.passMarks}
                      </div>
                    </th>
                  ))}

                  <th className="min-w-[100px] border-b border-r border-slate-200 px-3 py-3 text-center">
                    Total
                  </th>

                  <th className="min-w-[115px] border-b border-slate-200 px-3 py-3 text-center">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody>
                {students.map((student, index) => {
                  const editable = isStudentEditable(student);

                  const total = calculateTotal(
                    student.enrollmentId
                  );

                  return (
                    <tr
                      key={student.enrollmentId}
                      className={`text-sm ${
                        index % 2 === 0
                          ? "bg-white"
                          : "bg-slate-50/50"
                      } hover:bg-blue-50/40`}
                    >
                      <td className="sticky left-0 z-10 border-b border-r border-slate-200 bg-inherit px-4 py-3">
                        <div className="font-semibold text-slate-800">
                          {getStudentName(student)}
                        </div>

                        <div className="mt-1 text-[11px] text-slate-400">
                          {student.admissionNumber}
                        </div>
                      </td>

                      <td className="border-b border-r border-slate-200 px-3 py-3 font-semibold tabular-nums text-slate-600">
                        {student.rollNumber || "—"}
                      </td>

                      {components.map((component) => {
                        const value =
                          marks[student.enrollmentId]
                            ?.componentMarks?.[component.id] ?? "";

                        return (
                          <td
                            key={component.id}
                            className="border-b border-r border-slate-200 px-3 py-2"
                          >
                            <input
                              type="number"
                              min="0"
                              max={component.fullMarks}
                              step="1"
                              value={value}
                              disabled={!editable}
                              onChange={(event) =>
                                updateComponentMark(
                                  student.enrollmentId,
                                  component.id,
                                  event.target.value
                                )
                              }
                              placeholder="—"
                              aria-label={`${component.name} marks for ${getStudentName(
                                student
                              )}`}
                              className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 text-center text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-500"
                            />
                          </td>
                        );
                      })}

                      <td className="border-b border-r border-slate-200 px-3 py-3 text-center">
                        <span className="font-bold tabular-nums text-slate-900">
                          {total}
                        </span>
                      </td>

                      <td className="border-b border-slate-200 px-3 py-3 text-center">
                        <StatusLabel status={student.marksStatus} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {students.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Enter whole-number marks between 0 and each component's full marks.
            </span>

            <span>
              Submitted and approved records are read-only.
            </span>
          </div>
        )}
      </section>

      {/* BOTTOM ACTIONS */}

      {students.length > 0 && data.canEdit && (
        <div className="flex flex-col justify-end gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => saveMarks("save")}
            disabled={
              saving || editableStudents.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {saving ? (
              <Loader2
                size={16}
                className="animate-spin"
              />
            ) : (
              <Save size={16} />
            )}

            Save Draft
          </button>

          <button
            type="button"
            onClick={() => saveMarks("submit")}
            disabled={
              saving || editableStudents.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? (
              <Loader2
                size={16}
                className="animate-spin"
              />
            ) : (
              <Send size={16} />
            )}

            Submit Marks
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================
// INFORMATION CARD
// =====================================================

function InfoCard({ label, value, icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2 text-slate-400">
        {icon}

        <span className="text-[11px] font-bold uppercase tracking-wide">
          {label}
        </span>
      </div>

      <p className="mt-2 truncate text-sm font-bold text-slate-800">
        {value || "—"}
      </p>
    </div>
  );
}

// =====================================================
// SUMMARY CARD
// =====================================================

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
        {value ?? 0}
      </p>
    </div>
  );
}

// =====================================================
// MARKS STATUS
// =====================================================

function StatusLabel({ status }) {
  const styles = {
    draft: "bg-slate-100 text-slate-600",
    submitted: "bg-blue-50 text-blue-700",
    approved: "bg-emerald-50 text-emerald-700",
  };

  const labels = {
    draft: "Draft",
    submitted: "Submitted",
    approved: "Approved",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${
        styles[status] || styles.draft
      }`}
    >
      {labels[status] || "Draft"}
    </span>
  );
}
