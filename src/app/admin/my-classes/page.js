
"use client";

import { useEffect, useMemo, useState } from "react";

import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  GraduationCap,
  RefreshCw,
  School,
  Users,
} from "lucide-react";

export default function MyClassesPage() {
  const [data, setData] = useState(null);
  const [academicYear, setAcademicYear] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadClasses() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/my-classes", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load your classes."
        );
      }

      setData(result.data);
    } catch (err) {
      setError(
        err.message || "Something went wrong while loading classes."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClasses();
  }, []);

  const years = useMemo(() => {
    if (!data?.classes) return [];

    return [
      ...new Set(
        data.classes.map((item) => item.academicYear)
      ),
    ].sort((a, b) => String(b).localeCompare(String(a)));
  }, [data]);

  const visibleClasses = useMemo(() => {
    if (!data?.classes) return [];

    if (academicYear === "all") {
      return data.classes;
    }

    return data.classes.filter(
      (item) => item.academicYear === academicYear
    );
  }, [data, academicYear]);

  const visibleStudentCount = visibleClasses.reduce(
    (total, item) => total + item.studentCount,
    0
  );

  if (loading) {
    return (
      <div className="flex min-h-[350px] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <RefreshCw size={18} className="animate-spin" />
          Loading your assigned classes...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <AlertCircle
            className="mt-0.5 text-red-500"
            size={21}
          />

          <div className="flex-1">
            <h2 className="font-semibold text-slate-800">
              Unable to load My Classes
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {error}
            </p>

            <button
              type="button"
              onClick={loadClasses}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page introduction */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-blue-600">
              <GraduationCap size={20} />
              <span className="text-xs font-bold uppercase tracking-wider">
                Teacher Workspace
              </span>
            </div>

            <h2 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">
              My Classes
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              View your assigned classes, subjects and students.
            </p>
          </div>

          <button
            type="button"
            onClick={loadClasses}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {data?.teacher && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="font-semibold text-slate-800">
              {data.teacher.name}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {data.teacher.designation || "Teacher"}
              {data.teacher.employeeId
                ? ` · Employee ID: ${data.teacher.employeeId}`
                : ""}
            </p>
          </div>
        )}
      </section>

      {/* Summary cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Assigned Classes
              </p>

              <p className="mt-2 text-3xl font-bold text-slate-900">
                {visibleClasses.length}
              </p>
            </div>

            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <School size={23} />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Active Students
              </p>

              <p className="mt-2 text-3xl font-bold text-slate-900">
                {visibleStudentCount}
              </p>
            </div>

            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Users size={23} />
            </div>
          </div>
        </div>
      </section>

      {/* Academic year filter */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-bold text-slate-900">
            Your Teaching Assignments
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Only your active assignments are displayed.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <CalendarDays size={17} className="text-slate-400" />

          <select
            value={academicYear}
            onChange={(event) =>
              setAcademicYear(event.target.value)
            }
            className="min-w-[150px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400"
          >
            <option value="all">All academic years</option>

            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Class cards */}
      {visibleClasses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <School size={26} />
          </div>

          <h3 className="mt-4 font-semibold text-slate-800">
            No assigned classes yet
          </h3>

          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Your classes will appear here after the school
            administrator assigns you to a class or subject.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {visibleClasses.map((item) => (
            <article
              key={`${item.classSectionId}-${item.academicYear}`}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="border-b border-slate-100 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-blue-600">
                      Academic Year {item.academicYear}
                    </p>

                    <h3 className="mt-2 text-lg font-bold text-slate-900">
                      {item.className}
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      Section / Group: {item.sectionName}
                    </p>
                  </div>

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <School size={21} />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {item.isClassTeacher && (
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                      Class Teacher
                    </span>
                  )}

                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    {item.studentCount} Students
                  </span>
                </div>
              </div>

              <div className="p-5">
                <div className="mb-3 flex items-center gap-2">
                  <BookOpen size={17} className="text-slate-400" />

                  <h4 className="text-sm font-semibold text-slate-800">
                    Assigned Subjects
                  </h4>
                </div>

                {item.subjects.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-500">
                    No subject assignments recorded for this class.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {item.subjects.map((subject) => (
                      <span
                        key={subject.id}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: subject.color || "#2563EB",
                          }}
                        />

                        {subject.name}

                        {subject.code && (
                          <span className="text-slate-400">
                            ({subject.code})
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
