
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FileText,
  GraduationCap,
  Info,
  Loader2,
  Plus,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useSession } from "@/lib/auth-client";

const DEFAULT_SETTINGS = {
  examTypes: [
    "Half Yearly Examination",
    "Annual Examination",
    "Test Examination",
    "Model Test",
  ],
  defaultPassingRule: "overall",
  resultDisplay: {
    showGrade: true,
    showGradePoint: true,
    showPosition: true,
    showSubjectBreakdown: true,
  },
  generalInstructions: "",
};

const RESULT_OPTIONS = [
  {
    key: "showGrade",
    title: "Display Grade",
    description: "Show letter grades for subjects and overall results.",
    icon: GraduationCap,
  },
  {
    key: "showGradePoint",
    title: "Display Grade Point (GPA)",
    description: "Include grade points in published student results.",
    icon: BookOpen,
  },
  {
    key: "showPosition",
    title: "Display Class Position",
    description: "Show each student's position within their class.",
    icon: ShieldCheck,
  },
  {
    key: "showSubjectBreakdown",
    title: "Subject-wise Breakdown",
    description: "Display individual subject marks and results.",
    icon: FileText,
  },
];

function cloneSettings(settings) {
  return JSON.parse(JSON.stringify(settings));
}

function normalizeSettings(data) {
  return {
    ...DEFAULT_SETTINGS,
    ...data,
    examTypes: Array.isArray(data?.examTypes)
      ? data.examTypes
      : DEFAULT_SETTINGS.examTypes,
    resultDisplay: {
      ...DEFAULT_SETTINGS.resultDisplay,
      ...(data?.resultDisplay || {}),
    },
  };
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-4 focus:ring-blue-100 ${
        checked ? "bg-blue-600" : "bg-slate-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

function SectionHeading({ icon: Icon, title, description, number }) {
  return (
    <div className="mb-6 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
        <Icon size={20} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-bold text-slate-900">
            {title}
          </h3>

          {number && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
              {number}
            </span>
          )}
        </div>

        <p className="mt-1 text-sm leading-5 text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );
}

export default function ExaminationsPage() {
  const { data: session, isPending: sessionPending } = useSession();

  const [settings, setSettings] = useState(
    cloneSettings(DEFAULT_SETTINGS)
  );

  const [originalSettings, setOriginalSettings] = useState(
    cloneSettings(DEFAULT_SETTINGS)
  );

  const [newExamType, setNewExamType] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [showLeaveWarning, setShowLeaveWarning] = useState(false);

  const userRole = session?.user?.role;

  const canManage =
    userRole === "superAdmin" || userRole === "principal";

  const hasChanges =
    JSON.stringify(settings) !== JSON.stringify(originalSettings);

  useEffect(() => {
    if (sessionPending) return;

    if (!canManage) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadSettings() {
      try {
        setLoading(true);
        setError("");
        setLoadFailed(false);

        const response = await fetch("/api/exam-settings");
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load examination settings."
          );
        }

        const loaded = normalizeSettings(result.data);

        if (!cancelled) {
          setSettings(cloneSettings(loaded));
          setOriginalSettings(cloneSettings(loaded));
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Unable to load examination settings."
          );
          setLoadFailed(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, [sessionPending, canManage]);

  useEffect(() => {
    if (!hasChanges) {
      setShowLeaveWarning(false);
    }

    function handleBeforeUnload(event) {
      if (!hasChanges) return;

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );
    };
  }, [hasChanges]);

  function updateSetting(key, value) {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));

    setError("");
    setSuccess("");
  }

  function updateResultDisplay(key, value) {
    setSettings((current) => ({
      ...current,
      resultDisplay: {
        ...current.resultDisplay,
        [key]: value,
      },
    }));

    setError("");
    setSuccess("");
  }

  function addExamType(event) {
    event.preventDefault();

    const value = newExamType.trim();

    setError("");
    setSuccess("");

    if (!value) {
      setError("Please enter an examination type.");
      return;
    }

    if (value.length > 80) {
      setError("Examination type cannot exceed 80 characters.");
      return;
    }

    if (
      settings.examTypes.some(
        (type) => type.toLowerCase() === value.toLowerCase()
      )
    ) {
      setError("This examination type already exists.");
      return;
    }

    if (settings.examTypes.length >= 20) {
      setError("You can add a maximum of 20 examination types.");
      return;
    }

    updateSetting("examTypes", [
      ...settings.examTypes,
      value,
    ]);

    setNewExamType("");
  }

  function removeExamType(index) {
    if (settings.examTypes.length <= 1) {
      setError("At least one examination type is required.");
      return;
    }

    const type = settings.examTypes[index];

    if (!window.confirm(`Remove "${type}" from examination types?`)) {
      return;
    }

    updateSetting(
      "examTypes",
      settings.examTypes.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  async function handleSave(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!hasChanges) return;

    if (settings.examTypes.length === 0) {
      setError("Please add at least one examination type.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch("/api/exam-settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(settings),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save examination settings."
        );
      }

      const saved = cloneSettings(settings);

      setSettings(saved);
      setOriginalSettings(saved);
      setSuccess("Your examination settings have been saved successfully.");
    } catch (err) {
      setError(
        err.message || "Something went wrong while saving settings."
      );
    } finally {
      setSaving(false);
    }
  }

  function discardChanges() {
    setSettings(cloneSettings(originalSettings));
    setNewExamType("");
    setError("");
    setSuccess("");
  }

  if (sessionPending || loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Loading examination settings...
        </div>
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <ShieldCheck size={28} />
        </div>

        <h2 className="mt-4 text-xl font-bold text-slate-900">
          Access Restricted
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          Only the Super Admin and Principal can manage examination settings.
        </p>

        <Link
          href="/admin/dashboard"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 pb-28">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
          <Link
            href="/admin/dashboard"
            className="transition hover:text-blue-700"
          >
            Dashboard
          </Link>

          <ChevronRight size={13} />

          <span>Academics</span>

          <ChevronRight size={13} />

          <span className="text-slate-600">Examinations</span>

          <ChevronRight size={13} />

          <span className="text-blue-700">Settings</span>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm shadow-blue-200">
              <Settings2 size={23} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Examination Settings
              </h1>

              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
                Configure examination types, passing requirements and
                student result preferences for your school.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={17} />
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Configuration
              </p>

              <p className="text-xs font-bold text-slate-700">
                School-wide
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ALERTS */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700"
        >
          <AlertCircle size={19} className="mt-0.5 shrink-0" />

          <p className="flex-1 leading-6">{error}</p>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-700"
        >
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" />

          <p className="flex-1 leading-6">{success}</p>

          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Dismiss success message"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {loadFailed && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-semibold text-slate-800">
            Settings could not be loaded.
          </p>

          <p className="mt-1 text-sm text-slate-500">
            Please retry before making any changes.
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Retry
          </button>
        </div>
      )}

      {!loadFailed && (
        <form onSubmit={handleSave} className="space-y-5">
          {/* EXAMINATION TYPES */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5 sm:p-6">
              <SectionHeading
                icon={BookOpen}
                number="01"
                title="Examination Types"
                description="Manage the examination categories used when creating school examinations."
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-medium text-slate-500">
                    Total examination types
                  </p>

                  <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                    {settings.examTypes.length}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
                  <p className="text-xs font-medium text-slate-500">
                    Available capacity
                  </p>

                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all"
                        style={{
                          width: `${(settings.examTypes.length / 20) * 100}%`,
                        }}
                      />
                    </div>

                    <span className="text-xs font-semibold tabular-nums text-slate-600">
                      {settings.examTypes.length}/20
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h4 className="text-sm font-bold text-slate-800">
                  Examination categories
                </h4>

                <span className="text-xs text-slate-400">
                  {settings.examTypes.length} configured
                </span>
              </div>

              <div className="space-y-2">
                {settings.examTypes.map((type, index) => (
                  <div
                    key={`${type}-${index}`}
                    className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 transition hover:border-blue-200 hover:bg-slate-50/70 sm:px-4"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold tabular-nums text-blue-700">
                      {String(index + 1).padStart(2, "0")}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold text-slate-700">
                        {type}
                      </p>

                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Examination category
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeExamType(index)}
                      aria-label={`Remove ${type}`}
                      title="Remove examination type"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
                <label
                  htmlFor="newExamType"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Add a new examination type
                </label>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="newExamType"
                    type="text"
                    value={newExamType}
                    onChange={(event) =>
                      setNewExamType(event.target.value)
                    }
                    maxLength={80}
                    placeholder="e.g. First Term Examination"
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
                  />

                  <button
                    type="button"
                    onClick={addExamType}
                    disabled={
                      settings.examTypes.length >= 20 ||
                      !newExamType.trim()
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus size={17} />
                    Add Type
                  </button>
                </div>

                <p className="mt-2 text-xs text-slate-400">
                  Use a clear name that school administrators can easily recognize.
                </p>
              </div>
            </div>
          </section>

          {/* PASSING RULE */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeading
              icon={ShieldCheck}
              number="02"
              title="Default Passing Rule"
              description="Choose the default method for determining whether a student passes an examination."
            />

            <div className="grid gap-3 md:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  updateSetting("defaultPassingRule", "overall")
                }
                aria-pressed={settings.defaultPassingRule === "overall"}
                className={`relative rounded-xl border p-4 text-left transition ${
                  settings.defaultPassingRule === "overall"
                    ? "border-blue-500 bg-blue-50/60 ring-2 ring-blue-100"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {settings.defaultPassingRule === "overall" && (
                  <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white">
                    <Check size={14} />
                  </span>
                )}

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <GraduationCap size={21} />
                </div>

                <h4 className="mt-4 text-sm font-bold text-slate-900">
                  Overall Passing
                </h4>

                <p className="mt-2 pr-5 text-xs leading-6 text-slate-500">
                  Students pass when their combined marks meet or exceed the
                  overall passing requirement.
                </p>

                <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-blue-700">
                  {settings.defaultPassingRule === "overall"
                    ? "Currently selected"
                    : "Select this rule"}
                  <ChevronRight size={14} />
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateSetting(
                    "defaultPassingRule",
                    "component_wise"
                  )
                }
                aria-pressed={
                  settings.defaultPassingRule === "component_wise"
                }
                className={`relative rounded-xl border p-4 text-left transition ${
                  settings.defaultPassingRule === "component_wise"
                    ? "border-blue-500 bg-blue-50/60 ring-2 ring-blue-100"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {settings.defaultPassingRule === "component_wise" && (
                  <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-white">
                    <Check size={14} />
                  </span>
                )}

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                  <Settings2 size={21} />
                </div>

                <h4 className="mt-4 text-sm font-bold text-slate-900">
                  Component-wise Passing
                </h4>

                <p className="mt-2 pr-5 text-xs leading-6 text-slate-500">
                  Students must meet the minimum passing marks in every
                  individual examination component.
                </p>

                <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-blue-700">
                  {settings.defaultPassingRule === "component_wise"
                    ? "Currently selected"
                    : "Select this rule"}
                  <ChevronRight size={14} />
                </div>
              </button>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-800">
              <Info size={16} className="mt-0.5 shrink-0" />

              <p>
                This is the default for new examinations. Administrators
                can configure the passing rule for an individual examination
                when creating it.
              </p>
            </div>
          </section>

          {/* RESULT DISPLAY */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeading
              icon={FileText}
              number="03"
              title="Result Display Settings"
              description="Control which information is displayed to students after examination results are published."
            />

            <div className="divide-y divide-slate-100">
              {RESULT_OPTIONS.map((option) => {
                const Icon = option.icon;
                const enabled = settings.resultDisplay[option.key];

                return (
                  <div
                    key={option.key}
                    className="flex items-center gap-3 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                      <Icon size={19} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800">
                        {option.title}
                      </p>

                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {option.description}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`hidden text-[11px] font-semibold sm:block ${
                          enabled ? "text-emerald-600" : "text-slate-400"
                        }`}
                      >
                        {enabled ? "Enabled" : "Disabled"}
                      </span>

                      <Toggle
                        checked={enabled}
                        onChange={(value) =>
                          updateResultDisplay(option.key, value)
                        }
                        label={option.title}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* GENERAL INSTRUCTIONS */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <SectionHeading
              icon={BookOpen}
              number="04"
              title="General Examination Instructions"
              description="Write general guidelines that administrators can refer to when preparing school examinations."
            />

            <label
              htmlFor="generalInstructions"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Examination instructions
            </label>

            <textarea
              id="generalInstructions"
              value={settings.generalInstructions}
              onChange={(event) =>
                updateSetting(
                  "generalInstructions",
                  event.target.value
                )
              }
              rows={6}
              maxLength={10000}
              placeholder="Example:

1. Students must arrive at the examination hall 15 minutes before the examination.
2. Students must bring their examination materials.
3. Mobile phones and unauthorized materials are not permitted.
4. Students must follow the instructions of the examination supervisor."
              className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <CircleHelp size={14} />
                These are general guidelines for examination preparation.
              </div>

              <span className="text-xs tabular-nums text-slate-400">
                {settings.generalInstructions.length.toLocaleString()}/10,000
              </span>
            </div>
          </section>

          {/* SAVE BAR */}
          <div className="sticky bottom-3 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                {hasChanges ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-amber-500" />

                    <div>
                      <p className="text-xs font-bold text-slate-800">
                        Unsaved changes
                      </p>

                      <p className="text-[11px] text-slate-400">
                        Save your changes before leaving.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <CheckCircle2
                      size={17}
                      className="text-emerald-600"
                    />

                    <div>
                      <p className="text-xs font-bold text-slate-700">
                        All changes saved
                      </p>

                      <p className="text-[11px] text-slate-400">
                        Your settings are up to date.
                      </p>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={discardChanges}
                  disabled={!hasChanges || saving}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Discard Changes
                </button>

                <button
                  type="submit"
                  disabled={!hasChanges || saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-200 transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}

                  {saving ? "Saving Settings..." : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
