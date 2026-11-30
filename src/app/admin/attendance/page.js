
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Loader2,
  RefreshCw,
  Save,
  Users,
  X,
} from "lucide-react";

import Link from "next/link";
import { useSession } from "@/lib/auth-client";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getDhakaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getCurrentAcademicYear() {
  return getDhakaDate().slice(0, 4);
}

function isValidAcademicYear(value) {
  if (!/^\d{4}$/.test(String(value))) {
    return false;
  }

  const year = Number(value);

  return year >= 2000 && year <= 2100;
}

function getDateForYear(year, previousDate = getDhakaDate()) {
  if (!isValidAcademicYear(year)) {
    return previousDate;
  }

  const match = String(previousDate).match(
    /^\d{4}-(\d{2})-(\d{2})$/
  );

  const month = match?.[1] || "01";
  const day = match?.[2] || "01";

  const lastDay = new Date(
    Date.UTC(Number(year), Number(month), 0)
  ).getUTCDate();

  return `${year}-${month}-${String(
    Math.min(Number(day), lastDay)
  ).padStart(2, "0")}`;
}

const statusOptions = [
  {
    value: "present",
    label: "Present",
    short: "P",
  },
  {
    value: "absent",
    label: "Absent",
    short: "A",
  },
  {
    value: "late",
    label: "Late",
    short: "L",
  },
  {
    value: "excused",
    label: "Excused",
    short: "E",
  },
];

const statusStyles = {
  present: "border-emerald-200 bg-emerald-50 text-emerald-700",
  absent: "border-rose-200 bg-rose-50 text-rose-700",
  late: "border-amber-200 bg-amber-50 text-amber-700",
  excused: "border-blue-200 bg-blue-50 text-blue-700",
};

const selectedStatusStyles = {
  present: "border-emerald-600 bg-emerald-600 text-white",
  absent: "border-rose-600 bg-rose-600 text-white",
  late: "border-amber-500 bg-amber-500 text-white",
  excused: "border-blue-600 bg-blue-600 text-white",
};

/* -------------------------------------------------------------------------- */
/* Attendance page                                                            */
/* -------------------------------------------------------------------------- */

export default function AttendancePage() {
  const { data: sessionData, isPending: sessionPending } = useSession();

  const user = sessionData?.user;
  const role = user?.role;

  const currentYear = getCurrentAcademicYear();

  const [academicYear, setAcademicYear] = useState(
    getCurrentAcademicYear
  );

  const [sessionDate, setSessionDate] = useState(getDhakaDate);

  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");

  const [students, setStudents] = useState([]);
  const [attendanceSession, setAttendanceSession] = useState(null);

  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingRegister, setLoadingRegister] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Prevent older requests from replacing newer selections.
  const classesRequestId = useRef(0);
  const registerRequestId = useRef(0);

  const validYear = isValidAcademicYear(academicYear);

  const dateMatchesYear =
    validYear &&
    Boolean(sessionDate) &&
    sessionDate.slice(0, 4) === academicYear;

  const isAdministrator = ["superAdmin", "principal"].includes(role);

  const selectedClass = useMemo(
    () => classes.find((item) => item.id === classId) || null,
    [classes, classId]
  );

  const activeSections = useMemo(
    () => selectedClass?.sections?.filter((item) => item.isActive) || [],
    [selectedClass]
  );

  const selectedSection = useMemo(
    () => activeSections.find((item) => item.id === sectionId) || null,
    [activeSections, sectionId]
  );

  const canEdit =
    !attendanceSession ||
    attendanceSession.status !== "submitted" ||
    isAdministrator;

  const summary = useMemo(() => {
    const counts = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      unmarked: 0,
    };

    students.forEach((student) => {
      const status = student.attendanceStatus;

      if (
        status &&
        Object.prototype.hasOwnProperty.call(counts, status)
      ) {
        counts[status] += 1;
      } else {
        counts.unmarked += 1;
      }
    });

    return counts;
  }, [students]);

  const markedCount = students.length - summary.unmarked;

  const yearShortcuts = [
    Number(currentYear) - 1,
    Number(currentYear),
    Number(currentYear) + 1,
  ].filter((year) => year >= 2000 && year <= 2100);

  /* ------------------------------------------------------------------------ */
  /* Academic year and selection handlers                                     */
  /* ------------------------------------------------------------------------ */

  const handleAcademicYearChange = useCallback((value) => {
    setAcademicYear(value);

    if (isValidAcademicYear(value)) {
      setSessionDate((currentDate) =>
        getDateForYear(value, currentDate)
      );
    }

    setClassId("");
    setSectionId("");
    setClasses([]);
    setStudents([]);
    setAttendanceSession(null);
    setError("");
    setSuccess("");
  }, []);

  function handleClassChange(value) {
    const nextClass = classes.find((item) => item.id === value);

    setClassId(value);
    setSectionId(nextClass?.sections?.[0]?.id || "");
    setStudents([]);
    setAttendanceSession(null);
    setError("");
    setSuccess("");
  }

  function handleSectionChange(value) {
    setSectionId(value);
    setStudents([]);
    setAttendanceSession(null);
    setError("");
    setSuccess("");
  }

  function handleDateChange(value) {
    setSessionDate(value);
    setError("");
    setSuccess("");
  }

  /* ------------------------------------------------------------------------ */
  /* Load classes and sections                                                */
  /* ------------------------------------------------------------------------ */

  const loadClasses = useCallback(async () => {
    const requestId = ++classesRequestId.current;

    setLoadingClasses(true);
    setError("");

    if (!isValidAcademicYear(academicYear)) {
      setClasses([]);
      setClassId("");
      setSectionId("");
      setStudents([]);
      setAttendanceSession(null);

      setError(
        "Please enter a valid academic year between 2000 and 2100."
      );

      setLoadingClasses(false);
      return;
    }

    try {
      const response = await fetch(
        `/api/attendance/classes?academicYear=${encodeURIComponent(
          academicYear
        )}`,
        {
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (requestId !== classesRequestId.current) {
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load classes.");
      }

      const activeClasses = (result.data || [])
        .filter((item) => item.isActive)
        .map((item) => ({
          ...item,
          sections: (item.sections || []).filter(
            (section) => section.isActive
          ),
        }))
        .filter((item) => item.sections.length > 0);

      setClasses(activeClasses);

      setClassId((current) => {
        const stillExists = activeClasses.some(
          (item) => item.id === current
        );

        return stillExists
          ? current
          : activeClasses[0]?.id || "";
      });

      const firstClass = activeClasses[0];

      setSectionId((current) => {
        const stillExists = activeClasses.some((item) =>
          item.sections.some((section) => section.id === current)
        );

        return stillExists
          ? current
          : firstClass?.sections[0]?.id || "";
      });
    } catch (err) {
      if (requestId !== classesRequestId.current) {
        return;
      }

      setClasses([]);
      setClassId("");
      setSectionId("");

      setError(err.message || "Unable to load classes.");
    } finally {
      if (requestId === classesRequestId.current) {
        setLoadingClasses(false);
      }
    }
  }, [academicYear]);

  useEffect(() => {
    if (!user || !["superAdmin", "principal", "teacher"].includes(role)) {
      return;
    }

    loadClasses();

    return () => {
      classesRequestId.current += 1;
    };
  }, [user, role, loadClasses]);

  /* ------------------------------------------------------------------------ */
  /* Load student register and attendance records                             */
  /* ------------------------------------------------------------------------ */

  const loadRegister = useCallback(async () => {
    const requestId = ++registerRequestId.current;

    if (!sectionId || !academicYear || !sessionDate) {
      setStudents([]);
      setAttendanceSession(null);
      setLoadingRegister(false);
      return;
    }

    if (!isValidAcademicYear(academicYear)) {
      setStudents([]);
      setAttendanceSession(null);
      setLoadingRegister(false);
      return;
    }

    setLoadingRegister(true);
    setError("");
    setSuccess("");

    try {
      const params = new URLSearchParams({
        classSectionId: sectionId,
        academicYear,
        sessionDate,
      });

      const response = await fetch(
        `/api/attendance/register?${params.toString()}`,
        {
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (requestId !== registerRequestId.current) {
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load attendance register."
        );
      }

      setAttendanceSession(result.data.session);

      setStudents(
        (result.data.students || []).map((student) => ({
          ...student,
          attendanceStatus: student.attendanceStatus || "",
          remarks: student.remarks || "",
        }))
      );
    } catch (err) {
      if (requestId !== registerRequestId.current) {
        return;
      }

      setStudents([]);
      setAttendanceSession(null);

      setError(
        err.message || "Unable to load attendance register."
      );
    } finally {
      if (requestId === registerRequestId.current) {
        setLoadingRegister(false);
      }
    }
  }, [sectionId, academicYear, sessionDate]);

  useEffect(() => {
    if (!sectionId) {
      registerRequestId.current += 1;
      setStudents([]);
      setAttendanceSession(null);
      setLoadingRegister(false);
      return;
    }

    loadRegister();

    return () => {
      registerRequestId.current += 1;
    };
  }, [sectionId, academicYear, sessionDate, loadRegister]);

  /* ------------------------------------------------------------------------ */
  /* Attendance editing                                                       */
  /* ------------------------------------------------------------------------ */

  function updateStudent(studentId, changes) {
    setStudents((current) =>
      current.map((student) =>
        student.id === studentId
          ? {
              ...student,
              ...changes,
            }
          : student
      )
    );

    setSuccess("");
  }

  function markAll(status) {
    if (!canEdit || saving) {
      return;
    }

    setStudents((current) =>
      current.map((student) => ({
        ...student,
        attendanceStatus: status,
      }))
    );

    setSuccess("");
  }

  /* ------------------------------------------------------------------------ */
  /* Create attendance session when necessary                                 */
  /* ------------------------------------------------------------------------ */

  async function getOrCreateSession() {
    if (attendanceSession?.id) {
      return attendanceSession;
    }

    const response = await fetch("/api/attendance/sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        classSectionId: sectionId,
        sessionDate,
        academicYear,
        notes: "",
      }),
    });

    const result = await response.json();

    if (response.ok && result.success) {
      setAttendanceSession(result.data);
      return result.data;
    }

    if (response.status === 409) {
      await loadRegister();

      throw new Error(
        "An attendance session already exists. The register has been refreshed. Please try again."
      );
    }

    throw new Error(
      result.message || "Unable to create attendance session."
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Save draft or submit attendance                                          */
  /* ------------------------------------------------------------------------ */

  async function handleSave(action) {
    setError("");
    setSuccess("");

    if (!sectionId) {
      setError("Please select a class section.");
      return;
    }

    if (!validYear) {
      setError(
        "Please enter a valid academic year between 2000 and 2100."
      );
      return;
    }

    if (!sessionDate) {
      setError("Please select an attendance date.");
      return;
    }

    if (!dateMatchesYear) {
      setError(
        `The attendance date must belong to academic year ${academicYear}. Please correct the date before saving.`
      );
      return;
    }

    if (students.length === 0) {
      setError("There are no enrolled students in this section.");
      return;
    }

    if (!canEdit) {
      setError(
        "You do not have permission to edit this submitted attendance."
      );
      return;
    }

    if (action === "submit" && summary.unmarked > 0) {
      setError(
        `Please mark all students before submitting. ${summary.unmarked} student(s) are still unmarked.`
      );
      return;
    }

    const records = students
      .filter((student) => student.attendanceStatus)
      .map((student) => ({
        studentId: student.id,
        status: student.attendanceStatus,
        remarks: student.remarks || "",
      }));

    if (records.length === 0) {
      setError("Please mark at least one student before saving.");
      return;
    }

    setSaving(true);

    try {
      const currentSession = await getOrCreateSession();

      const response = await fetch("/api/attendance/records", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId: currentSession.id,
          action,
          records,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save attendance."
        );
      }

      setAttendanceSession(result.data.session);

      setSuccess(
        action === "submit"
          ? "Attendance submitted successfully."
          : "Attendance saved as draft successfully."
      );

      await loadRegister();
    } catch (err) {
      setError(err.message || "Unable to save attendance.");
    } finally {
      setSaving(false);
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Loading and access states                                                */
  /* ------------------------------------------------------------------------ */

  if (sessionPending) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2
          className="animate-spin text-blue-600"
          size={28}
        />
      </div>
    );
  }

  if (!user || !["superAdmin", "principal", "teacher"].includes(role)) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <AlertCircle
          className="mx-auto mb-3 text-rose-500"
          size={32}
        />

        <h1 className="text-lg font-bold text-slate-900">
          Access restricted
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          You do not have permission to access attendance management.
        </p>

        <Link
          href="/admin/dashboard"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
        >
          <ArrowLeft size={15} />
          Back to dashboard
        </Link>
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Main page                                                                */
  /* ------------------------------------------------------------------------ */

  return (
    <main className="min-h-screen bg-slate-50 px-3 py-4 sm:px-5 sm:py-5 lg:px-7">
      <div className="mx-auto max-w-[1500px]">

        {/* Compact page header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/admin/dashboard"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-blue-600"
            >
              <ArrowLeft size={14} />
              Dashboard
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Attendance
              </h1>

              {attendanceSession && (
                <span
                  className={`rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${
                    attendanceSession.status === "submitted"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {attendanceSession.status === "submitted"
                    ? "Submitted"
                    : "Draft"}
                </span>
              )}
            </div>

            <p className="mt-1 text-xs text-slate-500">
              Daily student attendance register
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
            <CalendarDays size={15} className="text-blue-600" />

            <div>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                Academic year
              </p>

              <p className="text-sm font-bold tabular-nums text-slate-800">
                {academicYear || "—"}
              </p>
            </div>
          </div>
        </div>

        {/* Compact filters */}
        <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <CalendarDays size={15} className="text-blue-600" />

            <h2 className="text-xs font-bold text-slate-800">
              Attendance details
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

            {/* Academic year */}
            <div>
              <label
                htmlFor="academicYear"
                className="mb-1.5 block text-[11px] font-semibold text-slate-500"
              >
                Academic year
              </label>

              <input
                id="academicYear"
                type="number"
                min="2000"
                max="2100"
                step="1"
                value={academicYear}
                onChange={(event) =>
                  handleAcademicYearChange(event.target.value)
                }
                placeholder="e.g. 2027"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
              />

              <div className="mt-2 flex flex-wrap gap-1.5">
                {yearShortcuts.map((year) => (
                  <button
                    key={year}
                    type="button"
                    onClick={() =>
                      handleAcademicYearChange(String(year))
                    }
                    className={`rounded-md px-2 py-1 text-[10px] font-bold transition ${
                      academicYear === String(year)
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                    }`}
                  >
                    {year}
                    {year === Number(currentYear) && " · Current"}
                  </button>
                ))}
              </div>
            </div>

            {/* Attendance date */}
            <div>
              <label
                htmlFor="sessionDate"
                className="mb-1.5 block text-[11px] font-semibold text-slate-500"
              >
                Attendance date
              </label>

              <input
                id="sessionDate"
                type="date"
                value={sessionDate}
                onChange={(event) =>
                  handleDateChange(event.target.value)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
              />

              <p
                className={`mt-2 text-[10px] font-medium ${
                  dateMatchesYear
                    ? "text-slate-400"
                    : "text-rose-600"
                }`}
              >
                {dateMatchesYear
                  ? `Date is within ${academicYear}.`
                  : `Select a date in ${academicYear}.`}
              </p>
            </div>

            {/* Class */}
            <div>
              <label
                htmlFor="attendanceClass"
                className="mb-1.5 block text-[11px] font-semibold text-slate-500"
              >
                Class
              </label>

              <select
                id="attendanceClass"
                value={classId}
                disabled={
                  loadingClasses ||
                  !validYear ||
                  classes.length === 0
                }
                onChange={(event) =>
                  handleClassChange(event.target.value)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100"
              >
                <option value="">
                  {loadingClasses ? "Loading..." : "Select class"}
                </option>

                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Section */}
            <div>
              <label
                htmlFor="attendanceSection"
                className="mb-1.5 block text-[11px] font-semibold text-slate-500"
              >
                Section / Group
              </label>

              <select
                id="attendanceSection"
                value={sectionId}
                disabled={!activeSections.length}
                onChange={(event) =>
                  handleSectionChange(event.target.value)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100"
              >
                <option value="">Select section</option>

                {activeSections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!validYear && (
            <p className="mt-3 text-xs font-medium text-rose-600">
              Enter an academic year between 2000 and 2100.
            </p>
          )}

          {validYear && !dateMatchesYear && (
            <p className="mt-3 text-xs font-medium text-rose-600">
              Attendance date must belong to academic year {academicYear}.
            </p>
          )}

          {selectedClass && selectedSection && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700">
                {selectedClass.name}
                <span className="mx-2 text-slate-300">/</span>
                {selectedSection.name}
              </p>

              <p className="text-[11px] text-slate-400">
                Section capacity: {selectedSection.capacity ?? "—"}
              </p>
            </div>
          )}
        </section>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />

            <p className="flex-1 leading-5">{error}</p>

            <button
              type="button"
              onClick={() => setError("")}
              className="rounded p-0.5 hover:bg-rose-100"
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Success message */}
        {success && (
          <div
            role="status"
            className="mb-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700"
          >
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <p className="leading-5">{success}</p>
          </div>
        )}

        {/* Student register */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

          {/* Register header */}
          <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Student attendance register
                  </h2>

                  <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                    {students.length} Students
                  </span>
                </div>

                <p className="mt-1 text-[11px] text-slate-500">
                  {selectedClass && selectedSection
                    ? `${selectedClass.name} · ${selectedSection.name} · ${academicYear}`
                    : "Select a class and section to view students."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={loadRegister}
                  disabled={
                    !sectionId ||
                    loadingRegister ||
                    loadingClasses
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw
                    size={13}
                    className={
                      loadingRegister ? "animate-spin" : ""
                    }
                  />
                  Refresh
                </button>

                {students.length > 0 && canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => markAll("present")}
                      disabled={saving}
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                    >
                      All Present
                    </button>

                    <button
                      type="button"
                      onClick={() => markAll("absent")}
                      disabled={saving}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      All Absent
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Inline attendance statistics */}
            {students.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3">
                <CompactStat
                  label="Present"
                  value={summary.present}
                  color="text-emerald-700"
                />

                <CompactStat
                  label="Absent"
                  value={summary.absent}
                  color="text-rose-700"
                />

                <CompactStat
                  label="Late"
                  value={summary.late}
                  color="text-amber-700"
                />

                <CompactStat
                  label="Excused"
                  value={summary.excused}
                  color="text-blue-700"
                />

                <CompactStat
                  label="Unmarked"
                  value={summary.unmarked}
                  color="text-slate-600"
                />

                <div className="ml-auto text-xs font-bold text-slate-700">
                  {markedCount}/{students.length} marked
                </div>
              </div>
            )}
          </div>

          {/* Loading */}
          {loadingClasses || loadingRegister ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-5 text-center">
              <Loader2
                size={24}
                className="animate-spin text-blue-600"
              />

              <div>
                <p className="text-sm font-semibold text-slate-800">
                  Loading student register
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Retrieving students and attendance records...
                </p>
              </div>
            </div>
          ) : !sectionId ? (
            <EmptyState
              icon={<Users size={27} />}
              title="No class section available"
              description={
                role === "teacher"
                  ? `No sections are assigned to your account for academic year ${academicYear}.`
                  : "Create an active class section before taking attendance."
              }
            />
          ) : students.length === 0 ? (
            <EmptyState
              icon={<Users size={27} />}
              title="No students enrolled"
              description={`There are no active student enrollment records in this section for academic year ${academicYear}. Check the student's enrollment or promotion record, then refresh this register.`}
            />
          ) : (
            <>
              {!canEdit && (
                <div className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium leading-5 text-amber-800">
                  <AlertCircle
                    size={15}
                    className="mt-0.5 shrink-0"
                  />

                  <p>
                    This attendance session has been submitted. Only
                    administrators can correct submitted attendance.
                  </p>
                </div>
              )}

              {/* Desktop student table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[850px] text-left">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="w-20 px-4 py-3.5">Roll</th>
                      <th className="px-4 py-3.5">Student name</th>
                      <th className="w-40 px-4 py-3.5">
                        Admission no.
                      </th>
                      <th className="px-4 py-3.5">
                        Attendance status
                      </th>
                      <th className="w-48 px-4 py-3.5">Remarks</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {students.map((student) => (
                      <tr
                        key={student.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3">
                          <span className="inline-flex min-w-8 items-center justify-center rounded-md bg-slate-100 px-2 py-1.5 text-xs font-bold tabular-nums text-slate-700">
                            {student.rollNumber ?? "—"}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <p className="text-sm font-semibold text-slate-800">
                            {student.firstName} {student.lastName}
                          </p>
                        </td>

                        <td className="px-4 py-3 text-xs font-medium text-slate-500">
                          {student.admissionNumber || "—"}
                        </td>

                        <td className="px-4 py-3">
                          <StatusButtons
                            value={student.attendanceStatus}
                            disabled={!canEdit || saving}
                            onChange={(value) =>
                              updateStudent(student.id, {
                                attendanceStatus: value,
                              })
                            }
                          />
                        </td>

                        <td className="px-4 py-3">
                          <input
                            type="text"
                            maxLength={500}
                            value={student.remarks}
                            disabled={!canEdit || saving}
                            onChange={(event) =>
                              updateStudent(student.id, {
                                remarks: event.target.value,
                              })
                            }
                            placeholder="Optional remarks"
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 disabled:bg-slate-100"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile student cards */}
              <div className="space-y-2.5 p-3 md:hidden">
                {students.map((student) => (
                  <div
                    key={student.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {student.firstName} {student.lastName}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-500">
                          Roll: {student.rollNumber ?? "—"} · Admission:{" "}
                          {student.admissionNumber || "—"}
                        </p>
                      </div>

                      {student.attendanceStatus ? (
                        <span
                          className={`shrink-0 rounded-md border px-2 py-1 text-[10px] font-bold ${
                            statusStyles[student.attendanceStatus] ||
                            "border-slate-200 bg-slate-50 text-slate-600"
                          }`}
                        >
                          {student.attendanceStatus.toUpperCase()}
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500">
                          UNMARKED
                        </span>
                      )}
                    </div>

                    <StatusButtons
                      value={student.attendanceStatus}
                      disabled={!canEdit || saving}
                      onChange={(value) =>
                        updateStudent(student.id, {
                          attendanceStatus: value,
                        })
                      }
                    />

                    <input
                      type="text"
                      maxLength={500}
                      value={student.remarks}
                      disabled={!canEdit || saving}
                      onChange={(event) =>
                        updateStudent(student.id, {
                          remarks: event.target.value,
                        })
                      }
                      placeholder="Remarks (optional)"
                      className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-xs outline-none transition placeholder:text-slate-400 focus:border-blue-500 disabled:bg-slate-100"
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Compact attendance actions */}
          {students.length > 0 && (
            <div className="border-t border-slate-200 bg-slate-50 px-4 py-3.5 sm:px-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-800">
                      {markedCount} of {students.length} marked
                    </span>

                    {summary.unmarked > 0 && (
                      <span className="text-slate-500">
                        · {summary.unmarked} remaining
                      </span>
                    )}

                    {attendanceSession?.status === "submitted" && (
                      <span className="text-emerald-700">
                        · Submitted
                      </span>
                    )}
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 sm:max-w-[220px]">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{
                        width: `${
                          students.length > 0
                            ? (markedCount / students.length) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => handleSave("save")}
                    disabled={
                      saving ||
                      !canEdit ||
                      markedCount === 0 ||
                      !validYear ||
                      !dateMatchesYear
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2
                        size={15}
                        className="animate-spin"
                      />
                    ) : (
                      <Save size={15} />
                    )}

                    Save draft
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSave("submit")}
                    disabled={
                      saving ||
                      !canEdit ||
                      summary.unmarked > 0 ||
                      students.length === 0 ||
                      !validYear ||
                      !dateMatchesYear
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2
                        size={15}
                        className="animate-spin"
                      />
                    ) : (
                      <Check size={15} />
                    )}

                    Submit attendance
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        <p className="mt-4 text-center text-[10px] text-slate-400">
          EduManage School ERP
        </p>
      </div>
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/* Small inline statistic                                                     */
/* -------------------------------------------------------------------------- */

function CompactStat({ label, value, color }) {
  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span className={`font-bold tabular-nums ${color}`}>
        {value}
      </span>

      <span className="text-slate-500">{label}</span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty state                                                                */
/* -------------------------------------------------------------------------- */

function EmptyState({ icon, title, description }) {
  return (
    <div className="flex min-h-[210px] flex-col items-center justify-center px-5 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
        {icon}
      </div>

      <h3 className="text-sm font-bold text-slate-800">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-slate-500">
        {description}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Attendance status buttons                                                  */
/* -------------------------------------------------------------------------- */

function StatusButtons({ value, disabled, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {statusOptions.map((option) => {
        const selected = value === option.value;

        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(option.value)}
            title={option.label}
            aria-label={option.label}
            aria-pressed={selected}
            className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
              selected
                ? selectedStatusStyles[option.value]
                : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            {option.short}

            <span className="ml-1 hidden lg:inline">
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
