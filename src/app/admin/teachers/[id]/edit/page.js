
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Save,
  UserRound,
  BriefcaseBusiness,
  Phone,
  Mail,
  MapPin,
  GraduationCap,
  Heart,
  FileText,
  AlertCircle,
  RefreshCw,
  LoaderCircle,
} from "lucide-react";

const INITIAL_FORM = {
  name: "",
  email: "",
  employeeId: "",
  phone: "",
  alternatePhone: "",
  gender: "",
  dateOfBirth: "",
  joiningDate: "",
  designation: "Teacher",
  qualification: "",
  specialization: "",
  experienceYears: "0",
  address: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  notes: "",
};

function getDateInputValue(value) {
  if (!value) return "";

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
}

function FormField({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder = "",
  required = false,
  maxLength,
  children,
}) {
  const controlClass =
    "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-50 disabled:bg-slate-50";

  return (
    <div className="min-w-0">
      <label
        htmlFor={name}
        className="text-sm font-semibold text-slate-700"
      >
        {label}
        {required && <span className="ml-1 text-rose-500">*</span>}
      </label>

      {children || (
        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          maxLength={maxLength}
          className={controlClass}
        />
      )}
    </div>
  );
}

function FormSection({ title, description, icon: Icon, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Icon size={19} />
        </div>

        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
        {children}
      </div>
    </section>
  );
}

export default function EditTeacherPage() {
  const params = useParams();
  const router = useRouter();
  const teacherId = params.id;

  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
          result.message || "Unable to load teacher information."
        );
      }

      const teacher = result.data;

      setForm({
        name: teacher.name || "",
        email: teacher.email || "",
        employeeId: teacher.employeeId || "",
        phone: teacher.phone || "",
        alternatePhone: teacher.alternatePhone || "",
        gender: teacher.gender || "",
        dateOfBirth: getDateInputValue(teacher.dateOfBirth),
        joiningDate: getDateInputValue(teacher.joiningDate),
        designation: teacher.designation || "Teacher",
        qualification: teacher.qualification || "",
        specialization: teacher.specialization || "",
        experienceYears: String(teacher.experienceYears ?? 0),
        address: teacher.address || "",
        emergencyContactName: teacher.emergencyContactName || "",
        emergencyContactPhone: teacher.emergencyContactPhone || "",
        notes: teacher.notes || "",
      });
    } catch (err) {
      if (err.name === "AbortError") return;

      setError(err.message || "Unable to load teacher information.");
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
  }, [fetchTeacher, teacherId]);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        ...form,
        experienceYears: Number(form.experienceYears),
      };

      const response = await fetch(
        `/api/teachers/${encodeURIComponent(teacherId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        const validationMessage =
          Array.isArray(result.errors) && result.errors.length > 0
            ? result.errors.join(" ")
            : result.message;

        throw new Error(
          validationMessage || "Unable to update teacher profile."
        );
      }

      setSuccess("Teacher profile updated successfully.");

      setTimeout(() => {
        router.push(`/admin/teachers/${teacherId}`);
        router.refresh();
      }, 700);
    } catch (err) {
      setError(err.message || "Something went wrong while saving.");
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-full bg-slate-50/70 p-4 sm:p-8">
        <div className="mx-auto max-w-5xl animate-pulse space-y-5">
          <div className="h-5 w-40 rounded bg-slate-200" />
          <div className="h-32 rounded-2xl bg-white" />
          <div className="h-72 rounded-2xl bg-white" />
          <div className="h-72 rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (error && !form.name) {
    return (
      <div className="flex min-h-full items-center justify-center bg-slate-50/70 p-5">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <AlertCircle size={30} className="mx-auto text-rose-600" />
          <h1 className="mt-4 text-lg font-bold text-slate-900">
            Unable to load teacher
          </h1>
          <p className="mt-2 text-sm text-slate-500">{error}</p>

          <div className="mt-6 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/admin/teachers")}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Back to directory
            </button>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-50/70">
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
        {/* Heading */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Link href="/admin/teachers" className="hover:text-blue-600">
                Teachers & Staff
              </Link>
              <span className="text-slate-300">/</span>
              <Link
                href={`/admin/teachers/${teacherId}`}
                className="hover:text-blue-600"
              >
                Teacher Profile
              </Link>
              <span className="text-slate-300">/</span>
              <span className="font-medium text-slate-700">Edit</span>
            </div>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Edit Teacher
            </h1>

            <p className="mt-1.5 text-sm text-slate-500">
              Update teacher personal, contact and employment information.
            </p>
          </div>

          <Link
            href={`/admin/teachers/${teacherId}`}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 sm:self-auto"
          >
            <ArrowLeft size={16} />
            Back to profile
          </Link>
        </div>

        {/* Alerts */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
          >
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Personal information */}
          <FormSection
            title="Personal information"
            description="Basic identity and account details"
            icon={UserRound}
          >
            <FormField
              label="Full name"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Enter full name"
              required
              maxLength={150}
            />

            <FormField
              label="Email address"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="teacher@example.com"
              required
              maxLength={255}
            />

            <FormField
              label="Gender"
              name="gender"
              value={form.gender}
              onChange={handleChange}
            >
              <select
                id="gender"
                name="gender"
                value={form.gender}
                onChange={handleChange}
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              >
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </FormField>

            <FormField
              label="Date of birth"
              name="dateOfBirth"
              type="date"
              value={form.dateOfBirth}
              onChange={handleChange}
            />
          </FormSection>

          {/* Contact information */}
          <FormSection
            title="Contact information"
            description="Phone numbers and residential address"
            icon={Phone}
          >
            <FormField
              label="Primary phone"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="01XXXXXXXXX"
              required
              maxLength={30}
            />

            <FormField
              label="Alternate phone"
              name="alternatePhone"
              value={form.alternatePhone}
              onChange={handleChange}
              placeholder="Optional phone number"
              maxLength={30}
            />

            <div className="sm:col-span-2 lg:col-span-3">
              <FormField
                label="Full address"
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="Village, post office, upazila, district"
              >
                <textarea
                  id="address"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Village, post office, upazila, district"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
                />
              </FormField>
            </div>
          </FormSection>

          {/* Employment information */}
          <FormSection
            title="Employment information"
            description="Official employment details and qualifications"
            icon={BriefcaseBusiness}
          >
            <FormField
              label="Employee ID"
              name="employeeId"
              value={form.employeeId}
              onChange={handleChange}
              placeholder="Enter employee ID"
              required
              maxLength={50}
            />

            <FormField
              label="Designation"
              name="designation"
              value={form.designation}
              onChange={handleChange}
              placeholder="Teacher"
              required
              maxLength={100}
            />

            <FormField
              label="Joining date"
              name="joiningDate"
              type="date"
              value={form.joiningDate}
              onChange={handleChange}
              required
            />

            <FormField
              label="Qualification"
              name="qualification"
              value={form.qualification}
              onChange={handleChange}
              placeholder="e.g. B.A., M.A., B.Ed."
              maxLength={180}
            />

            <FormField
              label="Specialization"
              name="specialization"
              value={form.specialization}
              onChange={handleChange}
              placeholder="e.g. Mathematics"
              maxLength={180}
            />

            <FormField
              label="Experience (years)"
              name="experienceYears"
              type="number"
              value={form.experienceYears}
              onChange={handleChange}
              placeholder="0"
            />
          </FormSection>

          {/* Emergency contact */}
          <FormSection
            title="Emergency contact"
            description="Contact information for emergencies"
            icon={Heart}
          >
            <FormField
              label="Contact name"
              name="emergencyContactName"
              value={form.emergencyContactName}
              onChange={handleChange}
              placeholder="Emergency contact name"
              maxLength={150}
            />

            <FormField
              label="Contact phone"
              name="emergencyContactPhone"
              value={form.emergencyContactPhone}
              onChange={handleChange}
              placeholder="01XXXXXXXXX"
              maxLength={30}
            />
          </FormSection>

          {/* Notes */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <FileText size={19} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Administrative notes
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Internal notes for authorized administrators
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                rows={4}
                placeholder="Add relevant administrative notes..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              />
            </div>
          </section>

          {/* Form actions */}
          <div className="sticky bottom-0 z-10 -mx-4 border-t border-slate-200 bg-white/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href={`/admin/teachers/${teacherId}`}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}
                {saving ? "Saving changes..." : "Save changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
