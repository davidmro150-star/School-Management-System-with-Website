
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  UserRound,
  Mail,
  Phone,
  BriefcaseBusiness,
  CalendarDays,
  GraduationCap,
  MapPin,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Pencil,
  User,
  Heart,
  Clock3,
  Hash,
  BookOpen,
} from "lucide-react";

const STATUS_STYLES = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  inactive: "bg-slate-100 text-slate-600 ring-slate-500/20",
  on_leave: "bg-amber-50 text-amber-700 ring-amber-600/20",
  resigned: "bg-orange-50 text-orange-700 ring-orange-600/20",
  terminated: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

function formatStatus(status) {
  const labels = {
    active: "Active",
    inactive: "Inactive",
    on_leave: "On leave",
    resigned: "Resigned",
    terminated: "Terminated",
  };

  return labels[status] || status || "Unknown";
}

function formatDate(value) {
  if (!value) return "Not provided";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not provided";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getInitials(name) {
  if (!name) return "T";

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${
        STATUS_STYLES[status] ||
        "bg-slate-100 text-slate-600 ring-slate-500/20"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          status === "active"
            ? "bg-emerald-500"
            : status === "on_leave"
              ? "bg-amber-500"
              : status === "terminated"
                ? "bg-rose-500"
                : "bg-slate-400"
        }`}
      />
      {formatStatus(status)}
    </span>
  );
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
        <Icon size={17} />
      </div>

      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="mt-1 break-words text-sm font-semibold text-slate-800">
          {value || "Not provided"}
        </p>
      </div>
    </div>
  );
}

function SectionCard({ title, description, icon: Icon, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Icon size={19} />
        </div>

        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500">{description}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
        {children}
      </div>
    </section>
  );
}

export default function TeacherProfilePage() {
  const params = useParams();
  const teacherId = params.id;

  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchTeacher = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/teachers/${encodeURIComponent(teacherId)}`,
        {
          method: "GET",
          cache: "no-store",
          signal,
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load teacher profile."
        );
      }

      setTeacher(result.data);
    } catch (err) {
      if (err.name === "AbortError") return;

      setError(err.message || "Unable to load teacher profile.");
      setTeacher(null);
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  }, [teacherId]);

  useEffect(() => {
    if (!teacherId) return;

    const controller = new AbortController();

    fetchTeacher(controller.signal);

    return () => controller.abort();
  }, [fetchTeacher, refreshKey, teacherId]);

  if (loading) {
    return (
      <div className="min-h-full bg-slate-50/70 p-4 sm:p-8">
        <div className="mx-auto max-w-6xl animate-pulse space-y-5">
          <div className="h-5 w-40 rounded bg-slate-200" />
          <div className="h-44 rounded-2xl bg-white" />
          <div className="h-64 rounded-2xl bg-white" />
          <div className="h-64 rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (error || !teacher) {
    return (
      <div className="flex min-h-full items-center justify-center bg-slate-50/70 p-5">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle size={27} />
          </div>

          <h1 className="mt-4 text-lg font-bold text-slate-900">
            Unable to load teacher profile
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            {error || "The requested teacher could not be found."}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setRefreshKey((value) => value + 1)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw size={15} />
              Try again
            </button>

            <Link
              href="/admin/teachers"
              className="inline-flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Back to directory
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-50/70">
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <Link
            href="/admin/teachers"
            className="transition hover:text-blue-600"
          >
            Teachers & Staff
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-medium text-slate-800">
            Teacher Profile
          </span>
        </div>

        {/* Profile header */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-2 bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-500" />

          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-xl font-bold text-blue-700 ring-1 ring-blue-100 sm:h-20 sm:w-20 sm:text-2xl">
                {getInitials(teacher.name)}
              </div>

              <div className="min-w-0">
                <h1 className="break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {teacher.name}
                </h1>

                <p className="mt-1 break-all text-sm text-slate-500">
                  {teacher.email}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StatusBadge status={teacher.employmentStatus} />

                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    ID: {teacher.employeeId}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/admin/teachers"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ArrowLeft size={16} />
                Back
              </Link>

              <Link
                href={`/admin/teachers/${encodeURIComponent(teacher.id)}/edit`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                <Pencil size={15} />
                Edit profile
              </Link>
            </div>
          </div>
        </section>

        {/* Professional information */}
        <SectionCard
          title="Professional information"
          description="Employment details and qualifications"
          icon={BriefcaseBusiness}
        >
          <InfoItem icon={Hash} label="Employee ID" value={teacher.employeeId} />
          <InfoItem icon={BriefcaseBusiness} label="Designation" value={teacher.designation} />
          <InfoItem icon={CalendarDays} label="Joining date" value={formatDate(teacher.joiningDate)} />
          <InfoItem icon={GraduationCap} label="Qualification" value={teacher.qualification} />
          <InfoItem icon={BookOpen} label="Specialization" value={teacher.specialization} />
          <InfoItem icon={Clock3} label="Teaching experience" value={`${teacher.experienceYears ?? 0} years`} />
        </SectionCard>

        {/* Personal information */}
        <SectionCard
          title="Personal information"
          description="Teacher identity and personal details"
          icon={UserRound}
        >
          <InfoItem icon={User} label="Full name" value={teacher.name} />
          <InfoItem icon={Mail} label="Email address" value={teacher.email} />
          <InfoItem icon={Phone} label="Primary phone" value={teacher.phone} />
          <InfoItem icon={Phone} label="Alternate phone" value={teacher.alternatePhone} />
          <InfoItem
            icon={UserRound}
            label="Gender"
            value={
              teacher.gender
                ? teacher.gender.charAt(0).toUpperCase() + teacher.gender.slice(1)
                : null
            }
          />
          <InfoItem icon={CalendarDays} label="Date of birth" value={formatDate(teacher.dateOfBirth)} />
        </SectionCard>

        {/* Address */}
        <SectionCard
          title="Address information"
          description="Residential address"
          icon={MapPin}
        >
          <div className="sm:col-span-2 lg:col-span-3">
            <InfoItem icon={MapPin} label="Full address" value={teacher.address} />
          </div>
        </SectionCard>

        {/* Emergency contact */}
        <SectionCard
          title="Emergency contact"
          description="Person to contact in case of emergency"
          icon={Heart}
        >
          <InfoItem icon={User} label="Contact name" value={teacher.emergencyContactName} />
          <InfoItem icon={UserRound} label="Relationship" value="Not recorded" />
          <InfoItem icon={Phone} label="Contact phone" value={teacher.emergencyContactPhone} />
        </SectionCard>

        {/* Account and record information */}
        <SectionCard
          title="Account & record information"
          description="System record information"
          icon={ShieldCheck}
        >
          <InfoItem
            icon={ShieldCheck}
            label="Email verification"
            value={teacher.emailVerified ? "Verified" : "Not verified"}
          />
          <InfoItem icon={CalendarDays} label="Created on" value={formatDate(teacher.createdAt)} />
          <InfoItem icon={Clock3} label="Last updated" value={formatDate(teacher.updatedAt)} />
        </SectionCard>

        {/* Notes */}
        {teacher.notes && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-sm font-bold text-slate-900">
              Administrative notes
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {teacher.notes}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
