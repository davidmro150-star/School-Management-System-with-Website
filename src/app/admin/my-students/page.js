
"use client";

import { useEffect, useState } from "react";
import {
  Users,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  GraduationCap,
  Phone,
  BookOpen,
  AlertCircle,
  User,
} from "lucide-react";
import { useSession } from "@/lib/auth-client";

const PAGE_SIZE = 20;
const CURRENT_YEAR = new Date().getFullYear();

const YEARS = Array.from(
  { length: 6 },
  (_, index) => String(CURRENT_YEAR - index)
);

const ALLOWED_ROLES = [
  "superAdmin",
  "principal",
  "teacher",
  "accountant",
];

function getStatusStyle(status) {
  const styles = {
    active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    inactive: "bg-gray-100 text-gray-600 ring-gray-200",
    graduated: "bg-blue-50 text-blue-700 ring-blue-200",
    transferred: "bg-amber-50 text-amber-700 ring-amber-200",
  };

  return styles[status] || "bg-gray-100 text-gray-600 ring-gray-200";
}

function formatName(student) {
  return [student.firstName, student.lastName]
    .filter(Boolean)
    .join(" ");
}

function StatCard({ icon: Icon, label, value, description }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{label}</p>

          <p className="mt-2 text-2xl font-bold text-gray-900">
            {value}
          </p>

          <p className="mt-1 text-xs text-gray-500">
            {description}
          </p>
        </div>

        <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
          <Icon size={23} />
        </div>
      </div>
    </div>
  );
}

export default function MyStudentsPage() {
  const { data: session, isPending: sessionPending } = useSession();

  const role = session?.user?.role;

  const canViewMyStudents = ALLOWED_ROLES.includes(role);
  const isTeacher = role === "teacher";

  const [students, setStudents] = useState([]);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });

  const [academicYear, setAcademicYear] = useState(
    String(CURRENT_YEAR)
  );

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("all");

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");

  // Debounce search input.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  // Load students according to the logged-in user's role.
  useEffect(() => {
    if (
      sessionPending ||
      !session ||
      !canViewMyStudents ||
      !academicYear
    ) {
      setStudents([]);
      setPagination({
        page: 1,
        limit: PAGE_SIZE,
        total: 0,
        totalPages: 1,
      });
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadStudents() {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
          academicYear,
        });

        if (debouncedSearch) {
          params.set("search", debouncedSearch);
        }

        if (status !== "all") {
          params.set("status", status);
        }

        const response = await fetch(
          `/api/students?${params.toString()}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load students."
          );
        }

        if (!cancelled) {
          setStudents(
            Array.isArray(result.data) ? result.data : []
          );

          setPagination(
            result.pagination || {
              page: 1,
              limit: PAGE_SIZE,
              total: 0,
              totalPages: 1,
            }
          );
        }
      } catch (err) {
        if (!cancelled) {
          setStudents([]);
          setError(
            err.message ||
              "Something went wrong while loading students."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadStudents();

    return () => {
      cancelled = true;
    };
  }, [
    sessionPending,
    session,
    canViewMyStudents,
    academicYear,
    debouncedSearch,
    status,
    page,
    refreshKey,
  ]);

  function handleAcademicYearChange(value) {
    setAcademicYear(value);
    setPage(1);
  }

  function handleStatusChange(value) {
    setStatus(value);
    setPage(1);
  }

  function refreshStudents() {
    setRefreshKey((current) => current + 1);
  }

  if (sessionPending) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2
          className="animate-spin text-indigo-600"
          size={30}
        />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-800">
        Please log in to access the student directory.
      </div>
    );
  }

  if (!canViewMyStudents) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
        You do not have permission to access the student directory.
      </div>
    );
  }

  const totalPages = Math.max(
    1,
    pagination.totalPages || 1
  );

  const workspaceLabel = isTeacher
    ? "Teacher Workspace"
    : "School Workspace";

  const directoryDescription = isTeacher
    ? "View students enrolled in your assigned classes and sections."
    : "View students enrolled across the school.";

  const studentCountLabel = isTeacher
    ? "Assigned Students"
    : "Total Students";

  const emptyDescription = isTeacher
    ? "No students match your current academic year and filters. Check your teaching assignments or try another search."
    : "No students match your current academic year and filters. Try another search or academic year.";

  return (
    <div className="space-y-6 pb-10">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <GraduationCap size={17} />
            {workspaceLabel}
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900">
            My Students
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            {directoryDescription}
          </p>
        </div>

        <button
          type="button"
          onClick={refreshStudents}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard
          icon={Users}
          label={studentCountLabel}
          value={pagination.total ?? 0}
          description={`Academic year ${academicYear}`}
        />

        <StatCard
          icon={BookOpen}
          label="Current Page"
          value={`${page} / ${totalPages}`}
          description={`${students.length} students displayed`}
        />
      </div>

      {/* Student directory */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 p-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Student Directory
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              {directoryDescription}
            </p>
          </div>

          {/* Filters */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="search"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search name or admission no."
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-3 text-sm text-gray-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <select
              value={academicYear}
              onChange={(event) =>
                handleAcademicYearChange(event.target.value)
              }
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              {YEARS.map((year) => (
                <option key={year} value={year}>
                  Academic Year {year}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(event) =>
                handleStatusChange(event.target.value)
              }
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="graduated">Graduated</option>
              <option value="transferred">Transferred</option>
            </select>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="m-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle
              size={19}
              className="mt-0.5 shrink-0"
            />

            <div>
              <p className="font-semibold">
                Unable to load students
              </p>

              <p className="mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center gap-3 py-16 text-sm text-gray-500">
            <Loader2
              className="animate-spin text-indigo-600"
              size={22}
            />
            Loading students...
          </div>
        )}

        {/* Table */}
        {!loading && !error && (
          <>
            {students.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-16 text-center">
                <div className="rounded-2xl bg-gray-100 p-4 text-gray-500">
                  <Users size={30} />
                </div>

                <h3 className="mt-4 font-semibold text-gray-900">
                  No students found
                </h3>

                <p className="mt-1 max-w-sm text-sm text-gray-500">
                  {emptyDescription}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">
                        Student
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Admission No.
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Class
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Section
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Roll
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Contact
                      </th>

                      <th className="px-5 py-4 font-semibold">
                        Status
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {students.map((student) => (
                      <tr
                        key={student.id}
                        className="transition hover:bg-gray-50"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                              <User size={19} />
                            </div>

                            <div>
                              <p className="font-semibold text-gray-900">
                                {formatName(student) ||
                                  "Unnamed Student"}
                              </p>

                              <p className="mt-0.5 text-xs text-gray-500">
                                {student.email || "No email"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 font-medium text-gray-700">
                          {student.admissionNumber || "—"}
                        </td>

                        <td className="px-5 py-4 text-gray-700">
                          {student.className || "—"}
                        </td>

                        <td className="px-5 py-4 text-gray-700">
                          {student.sectionName || "—"}
                        </td>

                        <td className="px-5 py-4 text-gray-700">
                          {student.rollNumber ?? "—"}
                        </td>

                        <td className="px-5 py-4">
                          {student.phone ? (
                            <a
                              href={`tel:${student.phone}`}
                              className="inline-flex items-center gap-2 text-gray-600 hover:text-indigo-600"
                            >
                              <Phone size={14} />
                              {student.phone}
                            </a>
                          ) : (
                            <span className="text-gray-400">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${getStatusStyle(
                              student.status
                            )}`}
                          >
                            {student.status || "unknown"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {students.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-gray-500">
                  Showing page {page} of {totalPages}
                  {" · "}
                  {pagination.total} students
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPage((current) =>
                        Math.max(1, current - 1)
                      )
                    }
                    disabled={page <= 1 || loading}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={16} />
                    Previous
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPage((current) =>
                        Math.min(totalPages, current + 1)
                      )
                    }
                    disabled={page >= totalPages || loading}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Access information */}
      <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
        <GraduationCap
          size={18}
          className="mt-0.5 shrink-0"
        />

        <p>
          {isTeacher
            ? "This directory displays students from your assigned classes and sections."
            : "This directory displays students across the school for administrative and accounting purposes."}
          {" "}
          Student profile editing and sensitive family information are
          not available from this page.
        </p>
      </div>
    </div>
  );
}
