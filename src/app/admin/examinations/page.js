
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Archive,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
} from "lucide-react";

const STATUS_OPTIONS = [
  "all",
  "draft",
  "scheduled",
  "ongoing",
  "completed",
  "published",
  "archived",
];

const STATUS_STYLES = {
  draft: "bg-slate-100 text-slate-700",
  scheduled: "bg-blue-50 text-blue-700",
  ongoing: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
  published: "bg-green-100 text-green-800",
  archived: "bg-red-50 text-red-700",
};

function formatDate(value) {
  if (!value) return "Not set";

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "Not set";

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function StatusBadge({ status }) {
  const normalized = String(status || "draft").toLowerCase();

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${
        STATUS_STYLES[normalized] || STATUS_STYLES.draft
      }`}
    >
      {normalized}
    </span>
  );
}

function StatCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {value}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">{description}</p>
        </div>

        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

export default function ExaminationsPage() {
  const [examinations, setExaminations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [archivingId, setArchivingId] = useState(null);

  const loadExaminations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/examinations");
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load examinations.");
      }

      setExaminations(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(err.message || "Unable to load examinations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExaminations();
  }, [loadExaminations]);

  const handleArchive = async (exam) => {
    const confirmed = window.confirm(
      `Are you sure you want to archive "${exam.name}"?\n\nThe examination will be marked as archived. Its academic records will not be permanently deleted.`
    );

    if (!confirmed) return;

    try {
      setArchivingId(exam.id);
      setError("");
      setSuccess("");

      const response = await fetch(
        `/api/examinations/${exam.id}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to archive examination.");
      }

      setSuccess(`${exam.name} was archived successfully.`);
      await loadExaminations();
    } catch (err) {
      setError(err.message || "Unable to archive examination.");
    } finally {
      setArchivingId(null);
    }
  };

  const academicYears = useMemo(() => {
    return [...new Set(
      examinations.map((exam) => exam.academicYear).filter(Boolean)
    )].sort((a, b) => b.localeCompare(a));
  }, [examinations]);

  const filteredExaminations = useMemo(() => {
    return examinations.filter((exam) => {
      const matchesSearch = [
        exam.name,
        exam.examinationType,
        exam.academicYear,
      ]
        .filter(Boolean)
        .some((value) =>
          value.toLowerCase().includes(search.toLowerCase().trim())
        );

      const matchesStatus =
        statusFilter === "all" || exam.status === statusFilter;

      const matchesYear =
        yearFilter === "all" || exam.academicYear === yearFilter;

      return matchesSearch && matchesStatus && matchesYear;
    });
  }, [examinations, search, statusFilter, yearFilter]);

  const statistics = useMemo(() => ({
    total: examinations.length,
    draft: examinations.filter((exam) => exam.status === "draft").length,
    active: examinations.filter(
      (exam) => exam.status === "scheduled" || exam.status === "ongoing"
    ).length,
    published: examinations.filter(
      (exam) => exam.status === "published"
    ).length,
  }), [examinations]);

  return (
    <div className="mx-auto max-w-[1350px] space-y-6 pb-10">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-400">
            <span>Academics</span>
            <ChevronRight size={13} />
            <span className="text-blue-700">Examinations</span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Examination Management
          </h1>

          <p className="mt-1 text-sm leading-6 text-slate-500">
            Create examinations, monitor their progress and manage
            examination activities.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/examinations/settings"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Settings size={17} />
            Settings
          </Link>

          <Link
            href="/admin/examinations/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
          >
            <Plus size={18} />
            Create Examination
          </Link>
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{error}</p>
          <button
            type="button"
            onClick={loadExaminations}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* SUCCESS */}
      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 size={18} />
          {success}
          <button
            type="button"
            onClick={() => setSuccess("")}
            className="ml-auto font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Examinations"
          value={statistics.total}
          description="All created examinations"
          icon={FileText}
          color="bg-blue-50 text-blue-700"
        />

        <StatCard
          title="Draft Examinations"
          value={statistics.draft}
          description="Not yet scheduled"
          icon={BookOpen}
          color="bg-slate-100 text-slate-600"
        />

        <StatCard
          title="Active Examinations"
          value={statistics.active}
          description="Scheduled or ongoing"
          icon={Clock}
          color="bg-amber-50 text-amber-700"
        />

        <StatCard
          title="Published Results"
          value={statistics.published}
          description="Examinations marked published"
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-700"
        />
      </div>

      {/* EXAMINATION LIST */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                All Examinations
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                View and monitor examinations created for your school.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 sm:w-64">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search examinations..."
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                />
              </div>

              <select
                value={yearFilter}
                onChange={(event) => setYearFilter(event.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="all">All academic years</option>
                {academicYears.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {STATUS_OPTIONS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize transition ${
                  statusFilter === status
                    ? "bg-blue-700 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {status === "all" ? "All Statuses" : status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-slate-500">
            <Loader2 size={20} className="animate-spin text-blue-600" />
            Loading examinations...
          </div>
        ) : filteredExaminations.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              {examinations.length === 0 ? (
                <GraduationCap size={27} />
              ) : (
                <Search size={25} />
              )}
            </div>

            <h3 className="mt-4 text-base font-bold text-slate-800">
              {examinations.length === 0
                ? "No examinations created yet"
                : "No matching examinations"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {examinations.length === 0
                ? "Create your first examination to begin managing schedules, marks and student results."
                : "Try changing your search or filters to find an examination."}
            </p>

            {examinations.length === 0 && (
              <Link
                href="/admin/examinations/new"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <Plus size={17} />
                Create First Examination
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* DESKTOP TABLE */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Examination</th>
                    <th className="px-5 py-4">Academic Year</th>
                    <th className="px-5 py-4">Participating Sections</th>
                    <th className="px-5 py-4">Examination Period</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredExaminations.map((exam) => (
                    <tr
                      key={exam.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <p className="text-sm font-bold text-slate-800">
                          {exam.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {exam.examinationType}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm font-medium text-slate-700">
                        {exam.academicYear}
                      </td>

                      <td className="px-5 py-4">
                        <span className="text-sm font-semibold text-slate-700">
                          {exam.sections?.length || 0}
                        </span>
                        <span className="ml-1 text-xs text-slate-400">
                          sections
                        </span>
                      </td>

                      <td className="px-5 py-4 text-xs leading-5 text-slate-600">
                        <div>{formatDate(exam.startDate)}</div>
                        <div className="text-slate-400">
                          to {formatDate(exam.endDate)}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={exam.status} />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/admin/examinations/${exam.id}`}
                            title="View examination"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Eye size={16} />
                          </Link>

                          {exam.status !== "published" &&
                            exam.status !== "archived" && (
                              <Link
                                href={`/admin/examinations/${exam.id}/edit`}
                                title="Edit examination"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                              >
                                <Pencil size={16} />
                              </Link>
                            )}

                          {exam.status !== "published" &&
                            exam.status !== "archived" && (
                              <button
                                type="button"
                                onClick={() => handleArchive(exam)}
                                disabled={archivingId === exam.id}
                                title="Archive examination (Super Admin)"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {archivingId === exam.id ? (
                                  <Loader2 size={16} className="animate-spin" />
                                ) : (
                                  <Archive size={16} />
                                )}
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="space-y-3 p-4 md:hidden">
              {filteredExaminations.map((exam) => (
                <article
                  key={exam.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-bold text-slate-800">
                        {exam.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {exam.examinationType}
                      </p>
                    </div>
                    <StatusBadge status={exam.status} />
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        Academic Year
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-700">
                        {exam.academicYear}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        Sections
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-700">
                        {exam.sections?.length || 0}
                      </p>
                    </div>

                    <div className="col-span-2">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">
                        Examination Period
                      </p>
                      <p className="mt-1 text-xs text-slate-700">
                        {formatDate(exam.startDate)} – {formatDate(exam.endDate)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={`/admin/examinations/${exam.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye size={15} />
                      View
                    </Link>

                    {exam.status !== "published" &&
                      exam.status !== "archived" && (
                        <Link
                          href={`/admin/examinations/${exam.id}/edit`}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                        >
                          <Pencil size={15} />
                          Edit
                        </Link>
                      )}

                    {exam.status !== "published" &&
                      exam.status !== "archived" && (
                        <button
                          type="button"
                          onClick={() => handleArchive(exam)}
                          disabled={archivingId === exam.id}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          {archivingId === exam.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Archive size={15} />
                          )}
                          Archive
                        </button>
                      )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {!loading && filteredExaminations.length > 0 && (
          <div className="border-t border-slate-100 px-5 py-3">
            <p className="text-xs text-slate-400">
              Showing {filteredExaminations.length} of {examinations.length} examinations
            </p>
          </div>
        )}
      </section>

      {/* QUICK LINKS */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/admin/examinations/settings"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 hover:bg-blue-50/30"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Settings size={19} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-800">
              Examination Settings
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Configure exam types and result preferences.
            </p>
          </div>
          <ChevronRight size={17} className="text-slate-400" />
        </Link>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck size={19} />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800">
              Examination Workflow
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Draft → Schedule → Marks → Review → Results
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
