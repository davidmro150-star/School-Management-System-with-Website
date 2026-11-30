
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Info,
  Loader2,
  ShieldCheck,
  Users,
  AlertCircle,
  Plus,
  Save,
  X,
  RefreshCw,
  CalendarClock,
  Palette,
  Filter,
  ClipboardList,
  CircleCheck,
} from "lucide-react";

const CLASS_COLUMNS = [6, 7, 8, 9, 10];

const STATUS_STYLES = {
  draft: "bg-slate-100 text-slate-700",
  scheduled: "bg-blue-50 text-blue-700",
  ongoing: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
  published: "bg-green-100 text-green-800",
  archived: "bg-red-50 text-red-700",
  cancelled: "bg-red-50 text-red-700",
};

const EMPTY_SCHEDULE_FORM = {
  examClassSectionId: "",
  subjectId: "",
  teacherSubjectAssignmentId: "",
  examDate: "",
  startTime: "10:00",
  endTime: "13:00",
};

function dateOnly(value) {
  return value ? String(value).slice(0, 10) : "";
}

function formatDate(value, short = false) {
  if (!value) return "Not set";

  const date = new Date(`${dateOnly(value)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: short ? "short" : "long",
    year: "numeric",
  });
}

function formatDay(value) {
  const date = new Date(`${dateOnly(value)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-BD", {
    weekday: "short",
  });
}

function formatTime(value) {
  if (!value) return "Not set";

  const [hours, minutes] = String(value).split(":").map(Number);

  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;

  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;

  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

function getSubjectColor(color) {
  return /^#[0-9a-f]{6}$/i.test(color || "")
    ? color
    : "#2563EB";
}

// Supports classNumericOrder from the API and falls back to className.
function getClassNumericOrder(section) {
  const numericOrder = Number(
    section.classNumericOrder ?? section.numericOrder
  );

  if (Number.isInteger(numericOrder) && numericOrder >= 6 && numericOrder <= 10) {
    return numericOrder;
  }

  const match = String(section.className || "").match(/\d+/);

  return match ? Number(match[0]) : null;
}

function InfoCard({ label, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon size={15} />
        {label}
      </div>
      <p className="mt-2 break-words text-sm font-bold text-slate-800">
        {value ?? "Not set"}
      </p>
    </div>
  );
}

function SectionCard({ section }) {
  const classOrder = getClassNumericOrder(section);

  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
        <GraduationCap size={20} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-slate-800">
          {section.className}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {classOrder >= 9 ? "Group" : "Section"}: {section.sectionName}
        </p>
      </div>

      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
        Class {classOrder || ""}
      </span>
    </div>
  );
}

function ScheduleStatus({ status }) {
  const normalized = String(status || "scheduled").toLowerCase();

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${
        STATUS_STYLES[normalized] || STATUS_STYLES.scheduled
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {normalized}
    </span>
  );
}

function SubjectBlock({ schedule }) {
  const color = getSubjectColor(schedule.subjectColor);

  return (
    <div
      className="rounded-lg border p-2.5 text-left"
      style={{
        borderColor: `${color}45`,
        backgroundColor: `${color}12`,
      }}
    >
      <div className="flex items-start gap-2">
        <span
          className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />

        <div className="min-w-0 flex-1">
          <p className="break-words text-xs font-bold" style={{ color }}>
            {schedule.subjectName}
          </p>

          <p className="mt-1 text-[10px] font-medium text-slate-500">
            {schedule.subjectCode || "Subject"}
          </p>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1 text-[10px] font-medium text-slate-600">
        <Clock size={11} />
        <span>
          {formatTime(schedule.startTime)} – {formatTime(schedule.endTime)}
        </span>
      </div>

      <div className="mt-2">
        <ScheduleStatus status={schedule.status} />
      </div>
    </div>
  );
}

// One section/group inside a class column.
function SectionTimetableGroup({
  section,
  date,
  schedules,
  canManage,
  onAdd,
}) {
  const classOrder = getClassNumericOrder(section);

  const cellSchedules = schedules
    .filter(
      (schedule) =>
        schedule.examClassSectionId === section.examClassSectionId &&
        dateOnly(schedule.examDate) === date
    )
    .sort((a, b) =>
      String(a.startTime || "").localeCompare(
        String(b.startTime || "")
      )
    );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />

          <p className="truncate text-xs font-bold text-slate-800">
            {section.sectionName}
          </p>
        </div>

        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-[9px] font-semibold text-slate-500">
          {classOrder >= 9 ? "GROUP" : "SECTION"}
        </span>
      </div>

      <div className="space-y-2">
        {cellSchedules.map((schedule) => (
          <SubjectBlock
            key={schedule.id}
            schedule={schedule}
          />
        ))}

        {cellSchedules.length === 0 && canManage && (
          <button
            type="button"
            onClick={() =>
              onAdd(section.examClassSectionId, date)
            }
            className="flex min-h-[62px] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-200 text-slate-400 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
            title={`Add subject for ${section.className} ${section.sectionName}`}
          >
            <Plus size={16} />
            <span className="text-[10px] font-semibold">
              Add Subject
            </span>
          </button>
        )}

        {cellSchedules.length === 0 && !canManage && (
          <div className="flex min-h-[55px] items-center justify-center rounded-lg bg-slate-50 text-[10px] text-slate-400">
            No examination
          </div>
        )}
      </div>
    </div>
  );
}

function getDatesBetween(startValue, endValue) {
  const start = dateOnly(startValue);
  const end = dateOnly(endValue);

  if (!start || !end || start > end) return [];

  const dates = [];
  const current = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);

  while (current <= last && dates.length < 100) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

export default function ExaminationDetailsPage() {
  const params = useParams();
  const examinationId = params.id;

  const [exam, setExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [scheduleData, setScheduleData] = useState({
    sections: [],
    schedules: [],
    subjects: [],
    teacherAssignments: [],
  });

  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState("");
  const [scheduleSuccess, setScheduleSuccess] = useState("");
  const [savingSchedule, setSavingSchedule] = useState(false);

  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [selectedSectionFilter, setSelectedSectionFilter] = useState("all");
  const [form, setForm] = useState(EMPTY_SCHEDULE_FORM);

  // =====================================================
  // LOAD EXAMINATION
  // =====================================================

  const loadExamination = useCallback(async () => {
    if (!examinationId) return;

    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/examinations/${encodeURIComponent(examinationId)}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load examination details."
        );
      }

      setExam(result.data);
    } catch (err) {
      setError(err.message || "Unable to load examination details.");
    } finally {
      setLoading(false);
    }
  }, [examinationId]);

  // =====================================================
  // LOAD SCHEDULES
  // =====================================================

  const loadSchedules = useCallback(async () => {
    if (!examinationId) return;

    try {
      setScheduleLoading(true);
      setScheduleError("");

      const response = await fetch(
        `/api/examinations/${encodeURIComponent(examinationId)}/schedules`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load examination schedules."
        );
      }

      const data = result.data || {};

      setScheduleData({
        sections: data.sections || [],
        schedules: data.schedules || [],
        subjects: data.subjects || [],
        teacherAssignments: data.teacherAssignments || [],
      });

      setForm((previous) => ({
        ...previous,
        examClassSectionId:
          previous.examClassSectionId ||
          data.sections?.[0]?.examClassSectionId ||
          "",
        examDate:
          previous.examDate ||
          dateOnly(data.examination?.startDate),
      }));
    } catch (err) {
      setScheduleError(
        err.message || "Unable to load examination schedules."
      );
    } finally {
      setScheduleLoading(false);
    }
  }, [examinationId]);

  useEffect(() => {
    loadExamination();
  }, [loadExamination]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  // =====================================================
  // FORM HELPERS
  // =====================================================

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
      ...(field === "subjectId"
        ? { teacherSubjectAssignmentId: "" }
        : {}),
    }));

    setScheduleError("");
    setScheduleSuccess("");
  }

  function openScheduleForm(sectionId = "", examDate = "") {
    setForm((previous) => ({
      ...EMPTY_SCHEDULE_FORM,
      examClassSectionId:
        sectionId || previous.examClassSectionId,
      examDate:
        examDate || previous.examDate || dateOnly(exam?.startDate),
    }));

    setScheduleError("");
    setScheduleSuccess("");
    setShowScheduleForm(true);

    window.setTimeout(() => {
      document.getElementById("schedule-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);
  }

  const selectedSection = useMemo(
    () =>
      scheduleData.sections.find(
        (section) =>
          section.examClassSectionId === form.examClassSectionId
      ),
    [scheduleData.sections, form.examClassSectionId]
  );

  const selectedSubject = useMemo(
    () =>
      scheduleData.subjects.find(
        (subject) => subject.id === form.subjectId
      ),
    [scheduleData.subjects, form.subjectId]
  );

  const availableTeacherAssignments = useMemo(() => {
    if (!selectedSection || !form.subjectId) return [];

    return scheduleData.teacherAssignments.filter(
      (assignment) =>
        assignment.subjectId === form.subjectId &&
        assignment.classSectionId === selectedSection.classSectionId
    );
  }, [
    scheduleData.teacherAssignments,
    selectedSection,
    form.subjectId,
  ]);

  // Section filter affects the contents of the class columns,
  // never the number of main class columns.
  const visibleSections = useMemo(() => {
    if (selectedSectionFilter === "all") {
      return scheduleData.sections;
    }

    return scheduleData.sections.filter(
      (section) =>
        section.examClassSectionId === selectedSectionFilter
    );
  }, [scheduleData.sections, selectedSectionFilter]);

  const timetableDates = useMemo(
    () => getDatesBetween(exam?.startDate, exam?.endDate),
    [exam?.startDate, exam?.endDate]
  );

  const scheduledCount = scheduleData.schedules.filter(
    (schedule) => schedule.status === "scheduled"
  ).length;

  const completedCount = scheduleData.schedules.filter(
    (schedule) => schedule.status === "completed"
  ).length;

  const cancelledCount = scheduleData.schedules.filter(
    (schedule) => schedule.status === "cancelled"
  ).length;

  const canManageSchedules =
    exam &&
    !["published", "archived", "completed"].includes(
      String(exam.status).toLowerCase()
    );

  // =====================================================
  // ADD SCHEDULE
  // =====================================================

  async function handleAddSchedule(event) {
    event.preventDefault();

    if (!form.examClassSectionId || !form.subjectId) {
      setScheduleError(
        "Please select a class section and subject."
      );
      return;
    }

    if (!form.examDate || !form.startTime || !form.endTime) {
      setScheduleError(
        "Please complete the date and time fields."
      );
      return;
    }

    if (form.endTime <= form.startTime) {
      setScheduleError(
        "End time must be later than start time."
      );
      return;
    }

    if (
      form.examDate < dateOnly(exam.startDate) ||
      form.examDate > dateOnly(exam.endDate)
    ) {
      setScheduleError(
        "The examination date must be within the examination date range."
      );
      return;
    }

    try {
      setSavingSchedule(true);
      setScheduleError("");
      setScheduleSuccess("");

      const response = await fetch(
        `/api/examinations/${encodeURIComponent(examinationId)}/schedules`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            examClassSectionId: form.examClassSectionId,
            subjectId: form.subjectId,
            teacherSubjectAssignmentId:
              form.teacherSubjectAssignmentId || null,
            examDate: form.examDate,
            startTime: form.startTime,
            endTime: form.endTime,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to create examination schedule."
        );
      }

      setScheduleSuccess(
        "Examination schedule added successfully."
      );

      setForm((previous) => ({
        ...EMPTY_SCHEDULE_FORM,
        examClassSectionId: previous.examClassSectionId,
        examDate: previous.examDate,
      }));

      await loadSchedules();
    } catch (err) {
      setScheduleError(
        err.message || "Unable to save examination schedule."
      );
    } finally {
      setSavingSchedule(false);
    }
  }

  // =====================================================
  // LOADING AND ERROR STATES
  // =====================================================

  if (loading) {
    return (
      <div className="flex min-h-72 items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2
          size={21}
          className="animate-spin text-blue-600"
        />
        Loading examination details...
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <AlertCircle size={24} />
        </div>

        <h2 className="mt-4 text-lg font-bold text-slate-900">
          Unable to load examination
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          {error || "The requested examination could not be found."}
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={loadExamination}
            className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Try Again
          </button>

          <Link
            href="/admin/examinations"
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to Examinations
          </Link>
        </div>
      </div>
    );
  }

  const status = String(exam.status || "draft").toLowerCase();
  const sections = Array.isArray(exam.sections)
    ? exam.sections
    : [];

  // =====================================================
  // PAGE
  // =====================================================

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 pb-10">
      {/* BREADCRUMB */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
        <Link
          href="/admin/dashboard"
          className="hover:text-blue-700"
        >
          Dashboard
        </Link>
        <span>/</span>
        <Link
          href="/admin/examinations"
          className="hover:text-blue-700"
        >
          Examinations
        </Link>
        <span>/</span>
        <span className="text-blue-700">
          Examination Details
        </span>
      </div>

      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
            <GraduationCap size={25} />
          </div>

          <div className="min-w-0">
            <h1 className="break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {exam.name}
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              {exam.examinationType} · Academic Year {exam.academicYear}
            </p>

            <div className="mt-3">
              <ScheduleStatus status={status} />
            </div>
          </div>
        </div>

        <Link
          href="/admin/examinations"
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowLeft size={16} />
          Back to Examinations
        </Link>
      </div>

      {/* EXAMINATION OVERVIEW */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Examination Overview
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Important information and configuration for this examination.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <InfoCard
            label="Academic Year"
            value={exam.academicYear}
            icon={CalendarDays}
          />
          <InfoCard
            label="Examination Type"
            value={exam.examinationType}
            icon={BookOpen}
          />
          <InfoCard
            label="Start Date"
            value={formatDate(exam.startDate)}
            icon={CalendarDays}
          />
          <InfoCard
            label="End Date"
            value={formatDate(exam.endDate)}
            icon={Clock}
          />
          <InfoCard
            label="Participating Sections"
            value={sections.length}
            icon={Users}
          />
          <InfoCard
            label="Passing Rule"
            value={
              exam.passingRule === "component_wise"
                ? "Component-wise"
                : "Overall"
            }
            icon={ShieldCheck}
          />
          <InfoCard
            label="Created"
            value={formatDate(exam.createdAt)}
            icon={FileText}
          />
          <InfoCard
            label="Current Status"
            value={
              status.charAt(0).toUpperCase() + status.slice(1)
            }
            icon={CheckCircle2}
          />
        </div>
      </section>

      {/* PARTICIPATING SECTIONS */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Participating Classes & Sections
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Classes and sections included in this examination.
            </p>
          </div>

          <span className="self-start rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
            {sections.length} Sections
          </span>
        </div>

        {sections.length > 0 ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {sections.map((section) => (
              <SectionCard
                key={section.examClassSectionId}
                section={section}
              />
            ))}
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <Users
              size={28}
              className="mx-auto text-slate-300"
            />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              No participating sections found
            </p>
          </div>
        )}
      </section>

      {/* DESCRIPTION */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <Info size={18} className="text-blue-700" />
          <h2 className="text-base font-bold text-slate-900">
            Examination Description
          </h2>
        </div>

        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">
          {exam.description || "No description has been added."}
        </p>
      </section>

      {/* INSTRUCTIONS */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-blue-700" />
          <h2 className="text-base font-bold text-slate-900">
            Examination Instructions
          </h2>
        </div>

        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">
          {exam.instructions || "No special instructions have been added."}
        </p>
      </section>

      {/* EXAMINATION TIMETABLE */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CalendarClock
                size={20}
                className="text-blue-700"
              />
              <h2 className="text-base font-bold text-slate-900">
                Examination Timetable
              </h2>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              Five class columns with their respective sections and groups.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadSchedules}
              disabled={scheduleLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={scheduleLoading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            {canManageSchedules && (
              <button
                type="button"
                onClick={() => openScheduleForm()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800"
              >
                <Plus size={15} />
                Add Schedule
              </button>
            )}
          </div>
        </div>

        {/* SUMMARY */}
        <div className="grid grid-cols-2 gap-3 border-b border-slate-100 p-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <ClipboardList size={15} />
              Total Schedules
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {scheduleData.schedules.length}
            </p>
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700">
              <CalendarClock size={15} />
              Scheduled
            </div>
            <p className="mt-2 text-2xl font-bold text-blue-900">
              {scheduledCount}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <CircleCheck size={15} />
              Completed
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-900">
              {completedCount}
            </p>
          </div>

          <div className="rounded-xl border border-red-100 bg-red-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-red-700">
              <X size={15} />
              Cancelled
            </div>
            <p className="mt-2 text-2xl font-bold text-red-900">
              {cancelledCount}
            </p>
          </div>
        </div>

        {/* ADD SCHEDULE FORM */}
        {showScheduleForm && canManageSchedules && (
          <div
            id="schedule-form"
            className="scroll-mt-6 border-b border-slate-100 bg-slate-50/70 p-4 sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Plus size={19} />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Add Examination Schedule
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Select a class, section/group, subject, date and examination time.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowScheduleForm(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-white hover:text-slate-700"
                aria-label="Close schedule form"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleAddSchedule}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Class & Section/Group{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <select
                    value={form.examClassSectionId}
                    onChange={(event) =>
                      updateForm(
                        "examClassSectionId",
                        event.target.value
                      )
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="">
                      Select class and section/group
                    </option>

                    {scheduleData.sections.map((section) => (
                      <option
                        key={section.examClassSectionId}
                        value={section.examClassSectionId}
                      >
                        {section.className} - {section.sectionName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Subject <span className="text-red-500">*</span>
                  </label>

                  <select
                    value={form.subjectId}
                    onChange={(event) =>
                      updateForm("subjectId", event.target.value)
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="">Select subject</option>

                    {scheduleData.subjects.map((subject) => (
                      <option
                        key={subject.id}
                        value={subject.id}
                      >
                        {subject.name} ({subject.code})
                      </option>
                    ))}
                  </select>

                  {selectedSubject && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/10"
                        style={{
                          backgroundColor: getSubjectColor(
                            selectedSubject.color
                          ),
                        }}
                      />
                      Saved subject color:{" "}
                      {selectedSubject.color || "#2563EB"}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Examination Date{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="date"
                    value={form.examDate}
                    min={dateOnly(exam.startDate)}
                    max={dateOnly(exam.endDate)}
                    onChange={(event) =>
                      updateForm("examDate", event.target.value)
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Assigned Teacher
                  </label>

                  <select
                    value={form.teacherSubjectAssignmentId}
                    onChange={(event) =>
                      updateForm(
                        "teacherSubjectAssignmentId",
                        event.target.value
                      )
                    }
                    disabled={
                      !form.subjectId ||
                      !form.examClassSectionId
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                  >
                    <option value="">
                      No teacher assigned
                    </option>

                    {availableTeacherAssignments.map(
                      (assignment) => (
                        <option
                          key={assignment.id}
                          value={assignment.id}
                        >
                          Teacher account: {assignment.teacherUserId}
                        </option>
                      )
                    )}
                  </select>

                  {form.subjectId &&
                    form.examClassSectionId &&
                    availableTeacherAssignments.length === 0 && (
                      <p className="mt-1.5 text-xs text-amber-700">
                        No active teacher assignment found for this subject and section.
                      </p>
                    )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Start Time{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(event) =>
                      updateForm("startTime", event.target.value)
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    End Time{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(event) =>
                      updateForm("endTime", event.target.value)
                    }
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              {scheduleError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle
                    size={17}
                    className="mt-0.5 shrink-0"
                  />
                  {scheduleError}
                </div>
              )}

              {scheduleSuccess && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                  <CheckCircle2
                    size={17}
                    className="mt-0.5 shrink-0"
                  />
                  {scheduleSuccess}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setForm({
                      ...EMPTY_SCHEDULE_FORM,
                      examClassSectionId: form.examClassSectionId,
                      examDate: form.examDate,
                    });
                    setScheduleError("");
                    setScheduleSuccess("");
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear Form
                </button>

                <button
                  type="submit"
                  disabled={savingSchedule || scheduleLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingSchedule ? (
                    <Loader2
                      size={16}
                      className="animate-spin"
                    />
                  ) : (
                    <Save size={16} />
                  )}

                  {savingSchedule ? "Saving..." : "Save Schedule"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* GRID FILTERS */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Class-wise Examination Timetable
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Five class columns. Sections and groups appear inside their respective class.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Filter
              size={15}
              className="shrink-0 text-slate-400"
            />

            <select
              value={selectedSectionFilter}
              onChange={(event) =>
                setSelectedSectionFilter(event.target.value)
              }
              className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 sm:w-64"
            >
              <option value="all">
                All Classes & Sections
              </option>

              {scheduleData.sections.map((section) => (
                <option
                  key={section.examClassSectionId}
                  value={section.examClassSectionId}
                >
                  {section.className} - {section.sectionName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* TIMETABLE GRID */}
        <div className="p-4 sm:p-5">
          {scheduleLoading ? (
            <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2
                size={19}
                className="animate-spin text-blue-600"
              />
              Loading examination timetable...
            </div>
          ) : scheduleError &&
            scheduleData.sections.length === 0 ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-center">
              <AlertCircle
                size={24}
                className="mx-auto text-red-500"
              />

              <p className="mt-2 text-sm font-semibold text-red-700">
                Unable to load timetable
              </p>

              <p className="mt-1 text-xs text-red-600">
                {scheduleError}
              </p>

              <button
                type="button"
                onClick={loadSchedules}
                className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Try Again
              </button>
            </div>
          ) : visibleSections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center">
              <Users
                size={28}
                className="mx-auto text-slate-300"
              />

              <p className="mt-3 text-sm font-semibold text-slate-700">
                No participating sections
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Add participating classes and sections to this examination first.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[1450px] border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="sticky left-0 z-20 w-[150px] min-w-[150px] border-b border-r border-slate-200 bg-slate-50 px-4 py-4 text-xs font-bold uppercase tracking-wide text-slate-600">
                      Exam Date
                    </th>

                    {CLASS_COLUMNS.map((classNumber) => (
                      <th
                        key={classNumber}
                        className="min-w-[260px] border-b border-r border-slate-200 px-4 py-4 text-center"
                      >
                        <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-sm font-bold text-blue-700">
                          {classNumber}
                        </div>

                        <p className="mt-2 text-sm font-bold text-slate-800">
                          Class {classNumber}
                        </p>

                        <p className="mt-1 text-[10px] font-medium text-slate-500">
                          {visibleSections.filter(
                            (section) =>
                              getClassNumericOrder(section) === classNumber
                          ).length}{" "}
                          sections/groups
                        </p>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {timetableDates.map((date) => (
                    <tr key={date} className="align-top">
                      {/* DATE COLUMN */}
                      <td className="sticky left-0 z-10 w-[150px] min-w-[150px] border-b border-r border-slate-200 bg-white px-4 py-4">
                        <p className="text-sm font-bold text-slate-800">
                          {formatDate(date, true)}
                        </p>

                        <p className="mt-1 text-xs font-medium text-slate-500">
                          {formatDay(date)}
                        </p>
                      </td>

                      {/* EXACTLY FIVE CLASS COLUMNS */}
                      {CLASS_COLUMNS.map((classNumber) => {
                        const classSections = visibleSections
                          .filter(
                            (section) =>
                              getClassNumericOrder(section) === classNumber
                          )
                          .sort((a, b) =>
                            String(a.sectionName || "").localeCompare(
                              String(b.sectionName || ""),
                              undefined,
                              { numeric: true }
                            )
                          );

                        return (
                          <td
                            key={`${date}-class-${classNumber}`}
                            className="min-w-[260px] border-b border-r border-slate-200 bg-slate-50/40 p-2 align-top"
                          >
                            <div className="flex min-h-[120px] flex-col gap-2">
                              {classSections.length > 0 ? (
                                classSections.map((section) => (
                                  <SectionTimetableGroup
                                    key={section.examClassSectionId}
                                    section={section}
                                    date={date}
                                    schedules={scheduleData.schedules}
                                    canManage={canManageSchedules}
                                    onAdd={openScheduleForm}
                                  />
                                ))
                              ) : (
                                <div className="flex min-h-[100px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white text-center">
                                  <GraduationCap
                                    size={20}
                                    className="text-slate-300"
                                  />

                                  <p className="mt-2 text-[11px] font-medium text-slate-400">
                                    No participating sections
                                  </p>
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}

                  {timetableDates.length === 0 && (
                    <tr>
                      <td
                        colSpan={CLASS_COLUMNS.length + 1}
                        className="px-5 py-12 text-center text-sm text-slate-500"
                      >
                        No examination dates are configured.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* COLOR GUIDE */}
        {scheduleData.schedules.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <Palette
                size={15}
                className="text-slate-400"
              />
              Subject colors are synchronized with Subject Management.
            </div>

            <p className="text-xs text-slate-500">
              Empty section cells can be used to add a subject to that date.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
