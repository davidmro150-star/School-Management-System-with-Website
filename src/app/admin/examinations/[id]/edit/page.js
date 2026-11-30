
"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  AlertCircle,
  CalendarDays,
  Loader2,
  Save,
} from "lucide-react";

const INITIAL_FORM = {
  name: "",
  examinationType: "",
  academicYear: "",
  startDate: "",
  endDate: "",
  description: "",
  instructions: "",
  passingRule: "overall",
};

function dateValue(value) {
  return value ? String(value).slice(0, 10) : "";
}

export default function EditExaminationPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id;

  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadExam = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      setError("");

      const response = await fetch(`/api/examinations/${id}`);
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load examination.");
      }

      const exam = result.data;

      if (["published", "archived"].includes(exam.status)) {
        throw new Error("Published or archived examinations cannot be edited.");
      }

      setForm({
        name: exam.name || "",
        examinationType: exam.examinationType || "",
        academicYear: exam.academicYear || "",
        startDate: dateValue(exam.startDate),
        endDate: dateValue(exam.endDate),
        description: exam.description || "",
        instructions: exam.instructions || "",
        passingRule: exam.passingRule || "overall",
      });
    } catch (err) {
      setError(err.message || "Unable to load examination.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadExam();
  }, [loadExam]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const response = await fetch(`/api/examinations/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update examination.");
      }

      router.push(`/admin/examinations/${id}`);
      router.refresh();
    } catch (err) {
      setError(err.message || "Unable to update examination.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 size={20} className="animate-spin text-blue-600" />
        Loading examination...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-10">
      <div>
        <Link
          href={`/admin/examinations/${id}`}
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700"
        >
          <ArrowLeft size={16} />
          Back to Examination Details
        </Link>

        <h1 className="text-2xl font-bold text-slate-900">
          Edit Examination
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Update the examination information and configuration.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
      >
        <div className="space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Basic Information
          </h2>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Examination Name *
            </label>
            <input
              name="name"
              value={form.name}
              onChange={updateField}
              required
              minLength={3}
              maxLength={180}
              className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
              placeholder="e.g. Annual Examination 2026"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Examination Type *
              </label>
              <input
                name="examinationType"
                value={form.examinationType}
                onChange={updateField}
                required
                maxLength={80}
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Academic Year *
              </label>
              <input
                name="academicYear"
                value={form.academicYear}
                onChange={updateField}
                required
                pattern="\d{4}(-\d{4})?"
                placeholder="2026"
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays size={18} className="text-blue-700" />
            <h2 className="text-base font-bold text-slate-900">
              Examination Period
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                Start Date *
              </label>
              <input
                type="date"
                name="startDate"
                value={form.startDate}
                onChange={updateField}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                End Date *
              </label>
              <input
                type="date"
                name="endDate"
                value={form.endDate}
                onChange={updateField}
                required
                min={form.startDate || undefined}
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Examination Configuration
          </h2>

          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            Passing Rule *
          </label>

          <select
            name="passingRule"
            value={form.passingRule}
            onChange={updateField}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500"
          >
            <option value="overall">Overall Passing</option>
            <option value="component_wise">Component-wise Passing</option>
          </select>

          <p className="mt-2 text-xs leading-5 text-slate-500">
            Overall passing checks the combined marks. Component-wise passing
            requires students to pass each configured mark component.
          </p>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            Additional Information
          </h2>

          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            Description
          </label>
          <textarea
            name="description"
            value={form.description}
            onChange={updateField}
            maxLength={5000}
            rows={4}
            className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
            placeholder="Write a short description..."
          />

          <label className="mb-1.5 mt-4 block text-sm font-semibold text-slate-700">
            Examination Instructions
          </label>
          <textarea
            name="instructions"
            value={form.instructions}
            onChange={updateField}
            maxLength={10000}
            rows={5}
            className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
            placeholder="Enter examination instructions..."
          />
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link
            href={`/admin/examinations/${id}`}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Save size={17} />
            )}
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
