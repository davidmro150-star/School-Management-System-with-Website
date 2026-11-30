
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  FileText,
  GraduationCap,
  Info,
  Loader2,
  Save,
  ShieldCheck,
  X,
} from "lucide-react";

const INITIAL_FORM = {
  name: "",
  examinationType: "",
  academicYear: "2026",
  description: "",
  startDate: "",
  endDate: "",
  passingRule: "overall",
  instructions: "",
  classSectionIds: [],
};

function FormSection({ icon: Icon, number, title, description, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Icon size={20} />
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">
              {title}
            </h2>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
              {number}
            </span>
          </div>
          <p className="mt-1 text-sm leading-5 text-slate-500">
            {description}
          </p>
        </div>
      </div>

      {children}
    </section>
  );
}

function FieldLabel({ children, required }) {
  return (
    <label className="mb-2 block text-sm font-semibold text-slate-700">
      {children}
      {required && <span className="ml-1 text-red-500">*</span>}
    </label>
  );
}

function TextInput({ className = "", ...props }) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50 disabled:bg-slate-100 ${className}`}
    />
  );
}

function SelectInput({ children, ...props }) {
  return (
    <div className="relative">
      <select
        {...props}
        className="w-full appearance-none rounded-xl border border-slate-300 bg-white px-4 py-3 pr-10 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50 disabled:bg-slate-100"
      >
        {children}
      </select>
      <ChevronDown
        size={17}
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
      />
    </div>
  );
}

export default function CreateExaminationPage() {
  const router = useRouter();

  const [form, setForm] = useState(INITIAL_FORM);
  const [classes, setClasses] = useState([]);
  const [examTypes, setExamTypes] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [optionsError, setOptionsError] = useState("");
  const [expandedClasses, setExpandedClasses] = useState([]);

  useEffect(() => {
    let cancelled = false;

    async function loadOptions() {
      try {
        setLoadingOptions(true);
        setOptionsError("");

        const response = await fetch("/api/examinations/options");
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load examination options."
          );
        }

        if (cancelled) return;

        const loadedClasses = result.data.classes || [];
        const loadedTypes = result.data.examTypes || [];

        setClasses(loadedClasses);
        setExamTypes(loadedTypes);

        setForm((current) => ({
          ...current,
          examinationType:
            current.examinationType || loadedTypes[0] || "",
          passingRule:
            result.data.defaultPassingRule || "overall",
        }));

        setExpandedClasses(
          loadedClasses.map((schoolClass) => schoolClass.id)
        );
      } catch (err) {
        if (!cancelled) {
          setOptionsError(
            err.message || "Unable to load examination options."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingOptions(false);
        }
      }
    }

    loadOptions();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setError("");
    setSuccess("");
  }

  function toggleClass(classId, checked) {
    const schoolClass = classes.find(
      (item) => item.id === classId
    );

    if (!schoolClass) return;

    const sectionIds = schoolClass.sections.map(
      (section) => section.id
    );

    setForm((current) => {
      const selected = new Set(current.classSectionIds);

      sectionIds.forEach((id) => {
        if (checked) {
          selected.add(id);
        } else {
          selected.delete(id);
        }
      });

      return {
        ...current,
        classSectionIds: Array.from(selected),
      };
    });

    setError("");
  }

  function toggleSection(sectionId, checked) {
    setForm((current) => {
      const selected = new Set(current.classSectionIds);

      if (checked) {
        selected.add(sectionId);
      } else {
        selected.delete(sectionId);
      }

      return {
        ...current,
        classSectionIds: Array.from(selected),
      };
    });

    setError("");
  }

  function toggleClassExpansion(classId) {
    setExpandedClasses((current) =>
      current.includes(classId)
        ? current.filter((id) => id !== classId)
        : [...current, classId]
    );
  }

  function selectAllSections() {
    const allIds = classes.flatMap((schoolClass) =>
      schoolClass.sections.map((section) => section.id)
    );

    updateField("classSectionIds", allIds);
  }

  function clearSections() {
    updateField("classSectionIds", []);
  }

  function isClassFullySelected(schoolClass) {
    return (
      schoolClass.sections.length > 0 &&
      schoolClass.sections.every((section) =>
        form.classSectionIds.includes(section.id)
      )
    );
  }

  function isClassPartiallySelected(schoolClass) {
    return schoolClass.sections.some((section) =>
      form.classSectionIds.includes(section.id)
    ) && !isClassFullySelected(schoolClass);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (form.name.trim().length < 3) {
      setError("Please enter an examination name with at least 3 characters.");
      return;
    }

    if (!form.examinationType) {
      setError("Please select an examination type.");
      return;
    }

    if (!/^\d{4}(?:-\d{4})?$/.test(form.academicYear.trim())) {
      setError("Enter a valid academic year, such as 2026 or 2026-2027.");
      return;
    }

    if (!form.startDate || !form.endDate) {
      setError("Please select both examination dates.");
      return;
    }

    if (form.endDate < form.startDate) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    if (form.classSectionIds.length === 0) {
      setError("Please select at least one class section.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch("/api/examinations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          examinationType: form.examinationType.trim(),
          academicYear: form.academicYear.trim(),
          description: form.description.trim(),
          instructions: form.instructions.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to create examination."
        );
      }

      setSuccess(
        "Examination created successfully and saved as Draft."
      );

      setForm(INITIAL_FORM);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      setTimeout(() => {
        router.push("/admin/examinations");
      }, 1500);
    } catch (err) {
      setError(
        err.message || "Something went wrong. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadingOptions) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
          <Loader2 size={19} className="animate-spin text-blue-600" />
          Loading examination options...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] space-y-6 pb-28">
      {/* BREADCRUMB */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
        <Link href="/admin/dashboard" className="hover:text-blue-700">
          Dashboard
        </Link>
        <ChevronRight size={13} />
        <Link href="/admin/examinations" className="hover:text-blue-700">
          Examinations
        </Link>
        <ChevronRight size={13} />
        <span className="text-blue-700">Create Examination</span>
      </div>

      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm shadow-blue-200">
            <GraduationCap size={24} />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Create Examination
            </h1>
            <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">
              Set up a new school examination and assign the classes
              and sections that will participate.
            </p>
          </div>
        </div>

        <Link
          href="/admin/examinations"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <ArrowLeft size={16} />
          Back to Examinations
        </Link>
      </div>

      {/* STATUS */}
      <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
        <Info size={18} className="shrink-0 text-blue-700" />
        <p className="text-xs leading-5 text-blue-800">
          New examinations are saved as <strong>Draft</strong>. You can
          configure schedules and marks after creating the examination.
        </p>
      </div>

      {optionsError && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <X size={18} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">Unable to load form options</p>
            <p className="mt-1">{optionsError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 font-semibold underline"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <X size={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{error}</p>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          <CheckCircle2 size={19} className="shrink-0" />
          <p>{success}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* BASIC INFORMATION */}
        <FormSection
          icon={FileText}
          number="01"
          title="Examination Information"
          description="Enter the basic details of this examination."
        >
          <div className="grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <FieldLabel required>Examination Name</FieldLabel>
              <TextInput
                value={form.name}
                onChange={(event) =>
                  updateField("name", event.target.value)
                }
                placeholder="e.g. Annual Examination 2026"
                maxLength={180}
                required
              />
            </div>

            <div>
              <FieldLabel required>Examination Type</FieldLabel>
              <SelectInput
                value={form.examinationType}
                onChange={(event) =>
                  updateField("examinationType", event.target.value)
                }
                required
                disabled={examTypes.length === 0}
              >
                <option value="">Select examination type</option>
                {examTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </SelectInput>

              {examTypes.length === 0 && (
                <p className="mt-2 text-xs text-amber-600">
                  Add examination types in Examination Settings first.
                </p>
              )}
            </div>

            <div>
              <FieldLabel required>Academic Year</FieldLabel>
              <TextInput
                value={form.academicYear}
                onChange={(event) =>
                  updateField("academicYear", event.target.value)
                }
                placeholder="2026 or 2026-2027"
                maxLength={9}
                required
              />
              <p className="mt-1.5 text-xs text-slate-400">
                Enter the school academic year.
              </p>
            </div>

            <div className="md:col-span-2">
              <FieldLabel>Description</FieldLabel>
              <textarea
                value={form.description}
                onChange={(event) =>
                  updateField("description", event.target.value)
                }
                rows={3}
                maxLength={5000}
                placeholder="Briefly describe this examination (optional)."
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
              />
            </div>
          </div>
        </FormSection>

        {/* CLASS AND SECTION SELECTION */}
        <FormSection
          icon={BookOpen}
          number="02"
          title="Classes & Sections"
          description="Select the classes and sections that will participate in this examination."
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Select participating sections
              </p>
              <p className="mt-1 text-xs text-slate-500">
                You can select an entire class or individual sections.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={selectAllSections}
                disabled={classes.length === 0}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={clearSections}
                disabled={form.classSectionIds.length === 0}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="mb-4 flex items-center justify-between rounded-xl bg-blue-50 px-4 py-3">
            <span className="text-xs font-medium text-blue-800">
              Selected sections
            </span>
            <span className="text-sm font-bold tabular-nums text-blue-800">
              {form.classSectionIds.length}
            </span>
          </div>

          {classes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center">
              <GraduationCap
                size={27}
                className="mx-auto text-slate-400"
              />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                No active classes or sections found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Activate classes and sections before creating an examination.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {classes.map((schoolClass) => {
                const expanded = expandedClasses.includes(
                  schoolClass.id
                );

                const fullySelected =
                  isClassFullySelected(schoolClass);

                const partiallySelected =
                  isClassPartiallySelected(schoolClass);

                return (
                  <div
                    key={schoolClass.id}
                    className="overflow-hidden rounded-xl border border-slate-200"
                  >
                    <div className="flex items-center gap-3 bg-slate-50 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={fullySelected}
                        ref={(element) => {
                          if (element) {
                            element.indeterminate =
                              partiallySelected;
                          }
                        }}
                        onChange={(event) =>
                          toggleClass(
                            schoolClass.id,
                            event.target.checked
                          )
                        }
                        aria-label={`Select all sections in ${schoolClass.name}`}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          toggleClassExpansion(schoolClass.id)
                        }
                        className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                      >
                        <span className="text-sm font-bold text-slate-800">
                          {schoolClass.name}
                          <span className="ml-2 text-xs font-normal text-slate-400">
                            {schoolClass.sections.length} sections
                          </span>
                        </span>

                        {expanded ? (
                          <ChevronDown
                            size={17}
                            className="shrink-0 text-slate-400"
                          />
                        ) : (
                          <ChevronRight
                            size={17}
                            className="shrink-0 text-slate-400"
                          />
                        )}
                      </button>
                    </div>

                    {expanded && (
                      <div className="grid gap-2 border-t border-slate-100 p-3 sm:grid-cols-2 lg:grid-cols-3">
                        {schoolClass.sections.map((section) => {
                          const checked =
                            form.classSectionIds.includes(section.id);

                          return (
                            <label
                              key={section.id}
                              className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 transition ${
                                checked
                                  ? "border-blue-200 bg-blue-50"
                                  : "border-slate-200 bg-white hover:bg-slate-50"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(event) =>
                                  toggleSection(
                                    section.id,
                                    event.target.checked
                                  )
                                }
                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                              />

                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-slate-700">
                                  Section {section.name}
                                </span>
                                {section.capacity && (
                                  <span className="mt-0.5 block text-[11px] text-slate-400">
                                    Capacity: {section.capacity}
                                  </span>
                                )}
                              </span>

                              {checked && (
                                <Check
                                  size={16}
                                  className="text-blue-600"
                                />
                              )}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </FormSection>

        {/* EXAMINATION DATES */}
        <FormSection
          icon={CalendarDays}
          number="03"
          title="Examination Period"
          description="Set the overall start and end dates for this examination."
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <FieldLabel required>Start Date</FieldLabel>
              <TextInput
                type="date"
                value={form.startDate}
                onChange={(event) =>
                  updateField("startDate", event.target.value)
                }
                required
              />
            </div>

            <div>
              <FieldLabel required>End Date</FieldLabel>
              <TextInput
                type="date"
                value={form.endDate}
                min={form.startDate || undefined}
                onChange={(event) =>
                  updateField("endDate", event.target.value)
                }
                required
              />
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
            <Info size={15} className="mt-0.5 shrink-0" />
            These dates represent the overall examination period. Individual
            subject examination dates and times will be configured later
            in Examination Schedule.
          </div>
        </FormSection>

        {/* PASSING RULE */}
        <FormSection
          icon={ShieldCheck}
          number="04"
          title="Passing Rule"
          description="Choose how the system will determine whether students pass this examination."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`relative flex cursor-pointer gap-3 rounded-xl border p-4 transition ${
                form.passingRule === "overall"
                  ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="passingRule"
                value="overall"
                checked={form.passingRule === "overall"}
                onChange={() =>
                  updateField("passingRule", "overall")
                }
                className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500"
              />

              <div>
                <p className="text-sm font-bold text-slate-800">
                  Overall Passing
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Students pass when their combined marks meet the
                  overall passing requirement.
                </p>
              </div>
            </label>

            <label
              className={`relative flex cursor-pointer gap-3 rounded-xl border p-4 transition ${
                form.passingRule === "component_wise"
                  ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="passingRule"
                value="component_wise"
                checked={form.passingRule === "component_wise"}
                onChange={() =>
                  updateField("passingRule", "component_wise")
                }
                className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500"
              />

              <div>
                <p className="text-sm font-bold text-slate-800">
                  Component-wise Passing
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Students must meet the minimum passing marks in
                  each individual examination component.
                </p>
              </div>
            </label>
          </div>
        </FormSection>

        {/* INSTRUCTIONS */}
        <FormSection
          icon={FileText}
          number="05"
          title="Examination Instructions"
          description="Add instructions specific to this examination."
        >
          <label
            htmlFor="examInstructions"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Instructions for this examination
          </label>

          <textarea
            id="examInstructions"
            value={form.instructions}
            onChange={(event) =>
              updateField("instructions", event.target.value)
            }
            rows={5}
            maxLength={10000}
            placeholder="Enter examination-specific instructions, guidelines or important notices (optional)."
            className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
          />

          <p className="mt-2 text-right text-xs text-slate-400">
            {form.instructions.length.toLocaleString()}/10,000
          </p>
        </FormSection>

        {/* SAVE BAR */}
        <div className="sticky bottom-3 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <CircleHelp size={18} />
              </div>

              <div>
                <p className="text-xs font-bold text-slate-800">
                  Save as Draft
                </p>
                <p className="text-[11px] text-slate-400">
                  You can schedule this examination later.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Link
                href="/admin/examinations"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={
                  saving ||
                  loadingOptions ||
                  !!optionsError ||
                  classes.length === 0 ||
                  examTypes.length === 0
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-blue-200 transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}

                {saving ? "Creating Examination..." : "Create Examination"}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
