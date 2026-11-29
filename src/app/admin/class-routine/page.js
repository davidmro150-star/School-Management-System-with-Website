
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  BookOpen,
  User,
  X,
  Save,
  AlertCircle,
  ChevronDown,
} from "lucide-react";

const DAYS = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
];

const currentYear = new Date().getFullYear().toString();

const emptyForm = {
  dayOfWeek: "Saturday",
  periodId: "",
  teacherSubjectAssignmentId: "",
};

const emptySubjectForm = {
  name: "",
  code: "",
  description: "",
  teacherUserId: "",
};

function formatTime(time) {
  if (!time) return "";

  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${minutes} ${suffix}`;
}

export default function ClassRoutinePage() {
  const [options, setOptions] = useState({
    sections: [],
    periods: [],
    assignments: [],
  });

  const [managementOptions, setManagementOptions] = useState({
    teachers: [],
    subjects: [],
    sections: [],
    classAssignments: [],
  });

  const [classSectionId, setClassSectionId] = useState("");
  const [academicYear, setAcademicYear] = useState(currentYear);

  const [entries, setEntries] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [subjectForm, setSubjectForm] = useState(emptySubjectForm);

  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showNewSubject, setShowNewSubject] = useState(false);

  // Existing subject or newly created subject.
  const [subjectMode, setSubjectMode] = useState("existing");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");

  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingRoutine, setLoadingRoutine] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingSubject, setSavingSubject] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // --------------------------------------------------
  // LOAD OPTIONS
  // --------------------------------------------------

  const loadOptions = useCallback(
    async ({ showLoader = true } = {}) => {
      try {
        if (showLoader) setLoadingOptions(true);
        setError("");

        const [routineResponse, assignmentResponse] =
          await Promise.all([
            fetch("/api/class-routine/options"),
            fetch("/api/teacher-subject-assignments/options"),
          ]);

        const [routineResult, assignmentResult] =
          await Promise.all([
            routineResponse.json(),
            assignmentResponse.json(),
          ]);

        if (!routineResponse.ok || !routineResult.success) {
          throw new Error(
            routineResult.message ||
              "Failed to load class routine options."
          );
        }

        if (!assignmentResponse.ok || !assignmentResult.success) {
          throw new Error(
            assignmentResult.message ||
              "Failed to load subject and teacher options."
          );
        }

        const routineData = routineResult.data || {};
        const assignmentData = assignmentResult.data || {};

        const nextOptions = {
          sections: routineData.sections || [],
          periods: routineData.periods || [],
          assignments: routineData.assignments || [],
        };

        const nextManagementOptions = {
          teachers: assignmentData.teachers || [],
          subjects: assignmentData.subjects || [],
          sections: assignmentData.sections || [],
          classAssignments: assignmentData.classAssignments || [],
        };

        setOptions(nextOptions);
        setManagementOptions(nextManagementOptions);

        if (!classSectionId && nextOptions.sections.length > 0) {
          setClassSectionId(nextOptions.sections[0].id);
        }

        return {
          routine: nextOptions,
          management: nextManagementOptions,
        };
      } catch (err) {
        setError(err.message || "Failed to load routine options.");
        return null;
      } finally {
        if (showLoader) setLoadingOptions(false);
      }
    },
    [classSectionId]
  );

  // --------------------------------------------------
  // LOAD ROUTINE
  // --------------------------------------------------

  const loadRoutine = useCallback(async () => {
    if (!classSectionId || !academicYear.trim()) {
      setEntries([]);
      return;
    }

    try {
      setLoadingRoutine(true);

      const params = new URLSearchParams({
        classSectionId,
        academicYear: academicYear.trim(),
      });

      const response = await fetch(
        `/api/class-routine?${params.toString()}`
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to load class routine."
        );
      }

      setEntries(result.data || []);
    } catch (err) {
      setError(err.message || "Failed to load class routine.");
    } finally {
      setLoadingRoutine(false);
    }
  }, [classSectionId, academicYear]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    loadRoutine();
  }, [loadRoutine]);

  // --------------------------------------------------
  // DERIVED DATA
  // --------------------------------------------------

  const selectedSection = useMemo(
    () =>
      options.sections.find(
        (section) => section.id === classSectionId
      ),
    [options.sections, classSectionId]
  );

  const availableAssignments = useMemo(
    () =>
      options.assignments.filter(
        (assignment) =>
          assignment.classSectionId === classSectionId &&
          assignment.academicYear === academicYear.trim()
      ),
    [options.assignments, classSectionId, academicYear]
  );

  const eligibleTeachers = useMemo(() => {
    const assignedTeacherIds = new Set(
      managementOptions.classAssignments
        .filter(
          (assignment) =>
            assignment.classSectionId === classSectionId &&
            assignment.academicYear === academicYear.trim()
        )
        .map((assignment) => assignment.teacherUserId)
    );

    return managementOptions.teachers.filter((teacher) =>
      assignedTeacherIds.has(teacher.userId)
    );
  }, [
    managementOptions.teachers,
    managementOptions.classAssignments,
    classSectionId,
    academicYear,
  ]);

  const periods = options.periods;

  const classPeriods = useMemo(
    () => periods.filter((period) => period.periodType === "class"),
    [periods]
  );

  const activeSubjects = managementOptions.subjects;

  function getEntry(day, periodId) {
    return entries.find(
      (entry) =>
        entry.dayOfWeek === day && entry.periodId === periodId
    );
  }

  // Find an existing active assignment instead of creating a duplicate.
  function findExistingAssignment(
    assignmentOptions,
    teacherUserId,
    subjectId
  ) {
    return assignmentOptions.find(
      (assignment) =>
        assignment.teacherUserId === teacherUserId &&
        assignment.subjectId === subjectId &&
        assignment.classSectionId === classSectionId &&
        assignment.academicYear === academicYear.trim() &&
        assignment.isActive === true
    );
  }

  // --------------------------------------------------
  // OPEN / CLOSE FORMS
  // --------------------------------------------------

  function openAddForm(day, periodId) {
    setEditingId(null);
    setForm({
      ...emptyForm,
      dayOfWeek: day,
      periodId,
    });
    setSubjectForm(emptySubjectForm);
    setSelectedSubjectId("");
    setSubjectMode("existing");
    setShowNewSubject(false);
    setMessage("");
    setError("");
    setShowForm(true);
  }

  function openEditForm(entry) {
    setEditingId(entry.id);
    setForm({
      dayOfWeek: entry.dayOfWeek,
      periodId: entry.periodId,
      teacherSubjectAssignmentId: entry.assignmentId,
    });
    setSubjectForm(emptySubjectForm);
    setShowNewSubject(false);
    setMessage("");
    setError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setShowNewSubject(false);
    setEditingId(null);
    setForm(emptyForm);
    setSubjectForm(emptySubjectForm);
    setSelectedSubjectId("");
    setSubjectMode("existing");
  }

  // --------------------------------------------------
  // ASSIGN EXISTING OR NEW SUBJECT TO TEACHER
  // --------------------------------------------------

  async function saveSubjectAssignment(subjectId, teacherUserId) {
    if (!subjectId || !teacherUserId) {
      throw new Error("Please select a subject and teacher.");
    }

    // First check whether the assignment already exists.
    let latestOptions = options;

    const existing = findExistingAssignment(
      latestOptions.assignments,
      teacherUserId,
      subjectId
    );

    if (existing) {
      return existing.id;
    }

    // Create the assignment if it does not already exist.
    const response = await fetch(
      "/api/teacher-subject-assignments",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          teacherUserId,
          subjectId,
          classSectionId,
          academicYear: academicYear.trim(),
        }),
      }
    );

    const result = await response.json();

    if (response.ok && result.success && result.data?.id) {
      return result.data.id;
    }

    // A duplicate may have been created elsewhere.
    // Refresh and reuse it instead of showing a duplicate error.
    if (response.status === 409) {
      const refreshed = await loadOptions({
        showLoader: false,
      });

      latestOptions = refreshed?.routine || options;

      const refreshedAssignment = findExistingAssignment(
        latestOptions.assignments,
        teacherUserId,
        subjectId
      );

      if (refreshedAssignment) {
        return refreshedAssignment.id;
      }
    }

    throw new Error(
      result.message || "Failed to assign the subject to this teacher."
    );
  }

  // --------------------------------------------------
  // USE EXISTING SUBJECT
  // --------------------------------------------------

  async function handleAssignExistingSubject() {
    if (!selectedSubjectId) {
      setError("Please select an existing subject.");
      return;
    }

    if (!subjectForm.teacherUserId) {
      setError("Please select a teacher.");
      return;
    }

    if (!classSectionId || !academicYear.trim()) {
      setError("Please select a class and academic year first.");
      return;
    }

    try {
      setSavingSubject(true);
      setError("");
      setMessage("");

      const assignmentId = await saveSubjectAssignment(
        selectedSubjectId,
        subjectForm.teacherUserId
      );

      setForm((previous) => ({
        ...previous,
        teacherSubjectAssignmentId: assignmentId,
      }));

      setShowNewSubject(false);
      setSubjectForm(emptySubjectForm);
      setSelectedSubjectId("");

      await loadOptions({ showLoader: false });

      setMessage(
        "Existing subject and teacher are ready. Now click Save Routine."
      );
    } catch (err) {
      setError(err.message || "Failed to assign existing subject.");
    } finally {
      setSavingSubject(false);
    }
  }

  // --------------------------------------------------
  // CREATE NEW SUBJECT
  // --------------------------------------------------

  async function handleCreateSubject() {
    if (!subjectForm.name.trim() || !subjectForm.code.trim()) {
      setError("Please enter the subject name and subject code.");
      return;
    }

    if (!subjectForm.teacherUserId) {
      setError("Please select a teacher for this subject.");
      return;
    }

    if (!classSectionId || !academicYear.trim()) {
      setError("Please select a class and academic year first.");
      return;
    }

    try {
      setSavingSubject(true);
      setError("");
      setMessage("");

      const subjectCode = subjectForm.code.trim().toUpperCase();
      let subjectId = "";

      // Step 1: Try to create the subject.
      const subjectResponse = await fetch("/api/subjects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: subjectForm.name.trim(),
          code: subjectCode,
          description: subjectForm.description.trim(),
        }),
      });

      const subjectResult = await subjectResponse.json();

      if (subjectResponse.ok && subjectResult.success) {
        subjectId = subjectResult.data?.id || "";
      } else {
        // If the code already exists, reuse the existing subject.
        const refreshed = await loadOptions({
          showLoader: false,
        });

        const existingSubject = (
          refreshed?.management?.subjects ||
          managementOptions.subjects
        ).find(
          (subject) =>
            subject.code.trim().toUpperCase() === subjectCode
        );

        if (existingSubject) {
          subjectId = existingSubject.id;
        } else {
          throw new Error(
            subjectResult.message || "Failed to create subject."
          );
        }
      }

      if (!subjectId) {
        throw new Error(
          "Subject was saved, but its ID was not returned. Please refresh the page."
        );
      }

      // Step 2: Assign the subject to the selected teacher.
      const assignmentId = await saveSubjectAssignment(
        subjectId,
        subjectForm.teacherUserId
      );

      // Step 3: Select the assignment in the routine form.
      setForm((previous) => ({
        ...previous,
        teacherSubjectAssignmentId: assignmentId,
      }));

      setSubjectForm(emptySubjectForm);
      setShowNewSubject(false);

      await loadOptions({ showLoader: false });

      setMessage(
        "Subject and teacher are ready. Now click Save Routine."
      );
    } catch (err) {
      setError(err.message || "Failed to create subject.");
    } finally {
      setSavingSubject(false);
    }
  }

  // --------------------------------------------------
  // SAVE ROUTINE
  // --------------------------------------------------

  async function handleSubmit(event) {
    event.preventDefault();

    if (!classSectionId || !academicYear.trim()) {
      setError("Please select a class section and academic year.");
      return;
    }

    if (!form.periodId || !form.teacherSubjectAssignmentId) {
      setError("Please select a subject and teacher.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const payload = {
        classSectionId,
        periodId: form.periodId,
        teacherSubjectAssignmentId:
          form.teacherSubjectAssignmentId,
        dayOfWeek: form.dayOfWeek,
        academicYear: academicYear.trim(),
      };

      const response = await fetch(
        editingId
          ? `/api/class-routine/${editingId}`
          : "/api/class-routine",
        {
          method: editingId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to save routine entry."
        );
      }

      closeForm();
      setMessage(result.message || "Routine saved successfully.");

      await loadRoutine();
    } catch (err) {
      setError(err.message || "Failed to save routine entry.");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // DELETE ROUTINE ENTRY
  // --------------------------------------------------

  async function handleDelete(entry) {
    const confirmed = window.confirm(
      `Delete ${entry.subjectName} from ${entry.dayOfWeek}, ${entry.periodName}?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      const response = await fetch(
        `/api/class-routine/${entry.id}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to delete routine entry."
        );
      }

      setMessage(result.message || "Routine entry deleted.");
      await loadRoutine();
    } catch (err) {
      setError(err.message || "Failed to delete routine entry.");
    }
  }

  const stats = useMemo(
    () => ({
      total: entries.length,
      subjects: new Set(entries.map((entry) => entry.subjectId)).size,
      teachers: new Set(
        entries.map((entry) => entry.teacherUserId)
      ).size,
    }),
    [entries]
  );

  if (loadingOptions) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-gray-500">
          <RefreshCw className="h-5 w-5 animate-spin" />
          Loading class routine...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* PAGE HEADING */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <CalendarDays className="h-4 w-4" />
            Academics / Class Routine
          </div>

          <h1 className="mt-2 text-2xl font-bold text-gray-900">
            Class Routine
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Create and manage weekly class schedules.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            openAddForm("Saturday", classPeriods[0]?.id || "")
          }
          disabled={!classSectionId || classPeriods.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#234b3b] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#173729] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Add Routine
        </button>
      </div>

      {/* MESSAGES */}
      {message && (
        <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError("")}>
            <X className="h-4 w-4 shrink-0" />
          </button>
        </div>
      )}

      {/* CLASS SELECTION */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 font-semibold text-gray-900">
          Select Class
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              Class & Section
            </label>

            <select
              value={classSectionId}
              onChange={(event) =>
                setClassSectionId(event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
            >
              {options.sections.length === 0 && (
                <option value="">No active sections available</option>
              )}

              {options.sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.className} - {section.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              Academic Year
            </label>

            <input
              type="text"
              value={academicYear}
              onChange={(event) =>
                setAcademicYear(event.target.value)
              }
              placeholder="e.g. 2026"
              maxLength={20}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
            />
          </div>
        </div>

        {selectedSection && (
          <p className="mt-3 text-xs text-gray-500">
            Showing routine for {selectedSection.className} -{" "}
            {selectedSection.name}
          </p>
        )}
      </div>

      {/* SUMMARY */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-2.5 text-blue-700">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Scheduled Classes</p>
              <p className="text-xl font-bold text-gray-900">
                {stats.total}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-50 p-2.5 text-green-700">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Subjects</p>
              <p className="text-xl font-bold text-gray-900">
                {stats.subjects}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-purple-50 p-2.5 text-purple-700">
              <User className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Teachers</p>
              <p className="text-xl font-bold text-gray-900">
                {stats.teachers}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* WEEKLY TIMETABLE */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              Weekly Timetable
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Select an empty period to add a subject and teacher.
            </p>
          </div>

          <button
            type="button"
            onClick={loadRoutine}
            disabled={loadingRoutine}
            className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                loadingRoutine ? "animate-spin" : ""
              }`}
            />
            Refresh
          </button>
        </div>

        {!classSectionId ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Please create or activate a class section first.
          </div>
        ) : !academicYear.trim() ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Please enter an academic year.
          </div>
        ) : periods.length === 0 ? (
          <div className="p-10 text-center">
            <Clock className="mx-auto h-8 w-8 text-gray-400" />
            <p className="mt-3 font-medium text-gray-800">
              No periods available
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Add periods and breaks in Period Management first.
            </p>
            <a
              href="/admin/class-periods"
              className="mt-3 inline-block text-sm font-medium text-[#234b3b] hover:underline"
            >
              Open Period Management
            </a>
          </div>
        ) : loadingRoutine ? (
          <div className="flex min-h-[250px] items-center justify-center gap-2 text-sm text-gray-500">
            <RefreshCw className="h-5 w-5 animate-spin" />
            Loading timetable...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left">
              <thead>
                <tr className="bg-gray-50">
                  <th className="sticky left-0 z-10 w-36 border-b border-r border-gray-200 bg-gray-50 p-3 text-xs font-semibold uppercase tracking-wide text-gray-600">
                    Period
                  </th>

                  {DAYS.map((day) => (
                    <th
                      key={day}
                      className="border-b border-gray-200 p-3 text-center text-xs font-semibold uppercase tracking-wide text-gray-600"
                    >
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {periods.map((period) => (
                  <tr key={period.id} className="border-b border-gray-100">
                    <td className="sticky left-0 z-10 border-r border-gray-200 bg-white p-3 align-top">
                      <p className="text-sm font-semibold text-gray-800">
                        {period.name}
                      </p>
                      <p className="mt-1 whitespace-nowrap text-xs text-gray-500">
                        {formatTime(period.startTime)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatTime(period.endTime)}
                      </p>
                    </td>

                    {DAYS.map((day) => {
                      const entry = getEntry(day, period.id);

                      if (period.periodType === "break") {
                        return (
                          <td
                            key={day}
                            className="bg-amber-50/70 p-2 text-center align-middle"
                          >
                            <div className="rounded-lg border border-amber-100 bg-amber-50 px-2 py-3">
                              <p className="text-xs font-semibold text-amber-800">
                                {period.name}
                              </p>
                              <p className="mt-1 text-[11px] text-amber-700">
                                Break
                              </p>
                            </div>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={day}
                          className="min-w-[135px] p-2 align-top"
                        >
                          {entry ? (
                            <div className="rounded-lg border border-green-200 bg-green-50 p-2.5">
                              <p className="text-xs font-semibold text-green-900">
                                {entry.subjectName}
                              </p>

                              <p className="mt-1 flex items-center gap-1 text-[11px] text-green-800">
                                <User className="h-3 w-3 shrink-0" />
                                {entry.teacherName}
                              </p>

                              <div className="mt-2 flex gap-2 border-t border-green-200 pt-2">
                                <button
                                  type="button"
                                  onClick={() => openEditForm(entry)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-green-800 hover:underline"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDelete(entry)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Delete
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAddForm(day, period.id)}
                              className="flex min-h-[88px] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 text-gray-400 transition hover:border-[#234b3b] hover:bg-green-50 hover:text-[#234b3b]"
                            >
                              <Plus className="h-4 w-4" />
                              <span className="text-xs">Add Subject</span>
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                <tr className="bg-gray-50">
                  <td className="sticky left-0 z-10 border-r border-gray-200 bg-gray-50 p-3">
                    <p className="text-sm font-semibold text-gray-700">
                      Weekly Holiday
                    </p>
                  </td>
                  <td
                    colSpan={6}
                    className="p-3 text-center text-sm font-medium text-gray-500"
                  >
                    Friday — School Closed
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ADD / EDIT ROUTINE FORM */}
      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                {editingId
                  ? "Edit Subject in Timetable"
                  : "Add Subject to Timetable"}
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Choose a subject and teacher for this period.
              </p>
            </div>

            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              aria-label="Close form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Day
                </label>
                <select
                  value={form.dayOfWeek}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      dayOfWeek: event.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
                >
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Period
                </label>
                <select
                  value={form.periodId}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      periodId: event.target.value,
                    })
                  }
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
                >
                  <option value="">Select period</option>
                  {classPeriods.map((period) => (
                    <option key={period.id} value={period.id}>
                      {period.name} ({formatTime(period.startTime)} -{" "}
                      {formatTime(period.endTime)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* SUBJECT AND TEACHER */}
            <div>
              <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label className="text-sm font-medium text-gray-700">
                  Subject & Teacher
                </label>

                {!editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewSubject((previous) => !previous);
                      setSubjectMode("existing");
                      setSelectedSubjectId("");
                      setSubjectForm(emptySubjectForm);
                      setError("");
                    }}
                    className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-[#234b3b] hover:underline"
                  >
                    <Plus className="h-4 w-4" />
                    Add / Assign Subject
                    <ChevronDown
                      className={`h-4 w-4 transition ${
                        showNewSubject ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                )}
              </div>

              {!showNewSubject && (
                <>
                  <select
                    value={form.teacherSubjectAssignmentId}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        teacherSubjectAssignmentId:
                          event.target.value,
                      })
                    }
                    required
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
                  >
                    <option value="">
                      Select subject and teacher
                    </option>

                    {availableAssignments.map((assignment) => (
                      <option
                        key={assignment.id}
                        value={assignment.id}
                      >
                        {assignment.subjectName} -{" "}
                        {assignment.teacherName}
                      </option>
                    ))}
                  </select>

                  {availableAssignments.length === 0 && (
                    <p className="mt-2 text-xs text-amber-700">
                      No subject and teacher assignments are available
                      for this class and academic year. Use Add / Assign
                      Subject to create one here.
                    </p>
                  )}
                </>
              )}

              {showNewSubject && (
                <div className="space-y-4 rounded-xl border border-green-200 bg-green-50/50 p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">
                      Assign Subject to Teacher
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Select an existing subject or create a new one.
                    </p>
                  </div>

                  {/* SUBJECT MODE */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSubjectMode("existing");
                        setError("");
                      }}
                      className={`rounded-lg px-3 py-2 text-sm font-medium ${
                        subjectMode === "existing"
                          ? "bg-[#234b3b] text-white"
                          : "border border-gray-300 bg-white text-gray-700"
                      }`}
                    >
                      Existing Subject
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSubjectMode("new");
                        setError("");
                      }}
                      className={`rounded-lg px-3 py-2 text-sm font-medium ${
                        subjectMode === "new"
                          ? "bg-[#234b3b] text-white"
                          : "border border-gray-300 bg-white text-gray-700"
                      }`}
                    >
                      Create New Subject
                    </button>
                  </div>

                  {/* EXISTING SUBJECT */}
                  {subjectMode === "existing" && (
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-gray-700">
                        Select Existing Subject
                      </label>

                      <select
                        value={selectedSubjectId}
                        onChange={(event) =>
                          setSelectedSubjectId(event.target.value)
                        }
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
                      >
                        <option value="">Select subject</option>
                        {activeSubjects.map((subject) => (
                          <option key={subject.id} value={subject.id}>
                            {subject.name} ({subject.code})
                          </option>
                        ))}
                      </select>

                      {activeSubjects.length === 0 && (
                        <p className="mt-2 text-xs text-amber-700">
                          No active subjects found. Choose Create New
                          Subject to add one.
                        </p>
                      )}
                    </div>
                  )}

                  {/* NEW SUBJECT */}
                  {subjectMode === "new" && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-sm font-medium text-gray-700">
                            Subject Name
                          </label>
                          <input
                            type="text"
                            value={subjectForm.name}
                            onChange={(event) =>
                              setSubjectForm({
                                ...subjectForm,
                                name: event.target.value,
                              })
                            }
                            placeholder="e.g. Mathematics"
                            maxLength={150}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-sm font-medium text-gray-700">
                            Subject Code
                          </label>
                          <input
                            type="text"
                            value={subjectForm.code}
                            onChange={(event) =>
                              setSubjectForm({
                                ...subjectForm,
                                code: event.target.value.toUpperCase(),
                              })
                            }
                            placeholder="e.g. MATH"
                            maxLength={50}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm uppercase outline-none focus:border-[#234b3b]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">
                          Description{" "}
                          <span className="font-normal text-gray-400">
                            (Optional)
                          </span>
                        </label>
                        <textarea
                          value={subjectForm.description}
                          onChange={(event) =>
                            setSubjectForm({
                              ...subjectForm,
                              description: event.target.value,
                            })
                          }
                          placeholder="Short description of this subject"
                          rows={2}
                          maxLength={5000}
                          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
                        />
                      </div>
                    </>
                  )}

                  {/* TEACHER */}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      Assign Teacher
                    </label>

                    <select
                      value={subjectForm.teacherUserId}
                      onChange={(event) =>
                        setSubjectForm({
                          ...subjectForm,
                          teacherUserId: event.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#234b3b]"
                    >
                      <option value="">Select teacher</option>
                      {eligibleTeachers.map((teacher) => (
                        <option
                          key={teacher.userId}
                          value={teacher.userId}
                        >
                          {teacher.name} ({teacher.employeeId})
                        </option>
                      ))}
                    </select>

                    {eligibleTeachers.length === 0 && (
                      <p className="mt-2 text-xs text-amber-700">
                        No teachers are assigned to this class for{" "}
                        {academicYear}. Please add a teacher in Teacher
                        Class Assignments first.
                      </p>
                    )}
                  </div>

                  {/* SUBJECT ACTIONS */}
                  <div className="flex flex-col-reverse gap-2 border-t border-green-200 pt-3 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewSubject(false);
                        setSubjectForm(emptySubjectForm);
                        setSelectedSubjectId("");
                        setSubjectMode("existing");
                      }}
                      className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={
                        subjectMode === "existing"
                          ? handleAssignExistingSubject
                          : handleCreateSubject
                      }
                      disabled={
                        savingSubject ||
                        !subjectForm.teacherUserId ||
                        eligibleTeachers.length === 0 ||
                        (subjectMode === "existing" &&
                          !selectedSubjectId) ||
                        (subjectMode === "new" &&
                          (!subjectForm.name.trim() ||
                            !subjectForm.code.trim()))
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#234b3b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#173729] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {savingSubject ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      {savingSubject
                        ? "Saving..."
                        : subjectMode === "existing"
                          ? "Assign Subject & Teacher"
                          : "Create Subject & Assign Teacher"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ROUTINE ACTIONS */}
            <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  saving ||
                  savingSubject ||
                  !form.periodId ||
                  !form.teacherSubjectAssignmentId
                }
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#234b3b] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#173729] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Routine"
                    : "Save Routine"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EMPTY SETUP GUIDANCE */}
      {options.sections.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="font-medium text-amber-900">
            No active classes or sections found.
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Set up your classes and sections before creating a routine.
          </p>
        </div>
      )}
    </div>
  );
}
