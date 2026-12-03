
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  LockKeyhole,
  Plus,
  Save,
  Trash2,
  Users,
  Copy,
} from "lucide-react";

function createEmptyComponent() {
  return {
    name: "",
    fullMarks: "0",
    passMarks: "0",
    isActive: true,
  };
}

function normalizeComponents(items = []) {
  return items.map((item) => ({
    id: item.id,
    name: item.name || "",
    fullMarks: String(item.fullMarks ?? 0),
    passMarks: String(item.passMarks ?? 0),
    isActive: item.isActive !== false,
  }));
}

function validateComponents(components) {
  if (!components.length) {
    return "Add at least one marks component.";
  }

  if (components.length > 20) {
    return "You can configure up to 20 components.";
  }

  for (const component of components) {
    if (!component.name.trim()) {
      return "Every component must have a name.";
    }

    const fullMarks = Number(component.fullMarks);
    const passMarks = Number(component.passMarks);

    if (!Number.isInteger(fullMarks) || fullMarks < 1) {
      return `Enter valid full marks for ${component.name}.`;
    }

    if (
      !Number.isInteger(passMarks) ||
      passMarks < 0 ||
      passMarks > fullMarks
    ) {
      return `Pass marks for ${component.name} must be between 0 and its full marks.`;
    }
  }

  if (!components.some((component) => component.isActive !== false)) {
    return "At least one component must be active.";
  }

  return "";
}

function getComponentsPayload(components) {
  return components.map((component) => ({
    name: component.name.trim(),
    fullMarks: Number(component.fullMarks),
    passMarks: Number(component.passMarks),
    isActive: component.isActive !== false,
  }));
}

export default function MarksComponentsEditor({
  examinationId,
  schedules = [],
  canManage = false,
}) {
  // Individual configuration
  const [scheduleId, setScheduleId] = useState("");
  const [components, setComponents] = useState([]);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Bulk configuration
  const [bulkSelectedIds, setBulkSelectedIds] = useState([]);
  const [bulkComponents, setBulkComponents] = useState([
    createEmptyComponent(),
  ]);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkMessage, setBulkMessage] = useState("");
  const [bulkError, setBulkError] = useState("");
  const [bulkExpanded, setBulkExpanded] = useState(false);

  // General messages
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedSchedule = useMemo(
    () => schedules.find((schedule) => schedule.id === scheduleId),
    [schedules, scheduleId]
  );

  const eligibleSchedules = useMemo(
    () =>
      schedules.filter(
        (schedule) =>
          String(schedule.status || "").toLowerCase() !== "cancelled"
      ),
    [schedules]
  );

  const activeComponents = components.filter(
    (component) => component.isActive !== false
  );

  const totalFullMarks = activeComponents.reduce(
    (total, component) =>
      total + (Number(component.fullMarks) || 0),
    0
  );

  const totalPassMarks = activeComponents.reduce(
    (total, component) =>
      total + (Number(component.passMarks) || 0),
    0
  );

  const bulkActiveComponents = bulkComponents.filter(
    (component) => component.isActive !== false
  );

  const bulkTotalFullMarks = bulkActiveComponents.reduce(
    (total, component) =>
      total + (Number(component.fullMarks) || 0),
    0
  );

  const bulkTotalPassMarks = bulkActiveComponents.reduce(
    (total, component) =>
      total + (Number(component.passMarks) || 0),
    0
  );

  function getScheduleLabel(schedule) {
    return `${schedule.className || "Class"}${
      schedule.sectionName ? ` - ${schedule.sectionName}` : ""
    } · ${schedule.subjectName || "Subject"} · ${
      schedule.examDate
        ? String(schedule.examDate).slice(0, 10)
        : "Date not set"
    }`;
  }

  function getComponentsUrl(id) {
    return `/api/examinations/${encodeURIComponent(
      examinationId
    )}/schedules/${encodeURIComponent(id)}/components`;
  }

  async function loadComponents(id) {
    if (!id) return;

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const response = await fetch(getComponentsUrl(id), {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load marks components."
        );
      }

      const data = result.data || {};

      setComponents(normalizeComponents(data.components || []));
      setLocked(Boolean(data.locked));
    } catch (err) {
      setError(
        err.message || "Unable to load marks components."
      );
      setComponents([]);
      setLocked(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (scheduleId) {
      loadComponents(scheduleId);
    } else {
      setComponents([]);
      setLocked(false);
      setError("");
      setSuccess("");
    }
  }, [scheduleId, examinationId]);

  // Individual component functions
  function updateComponent(index, field, value) {
    setComponents((previous) =>
      previous.map((component, currentIndex) =>
        currentIndex === index
          ? { ...component, [field]: value }
          : component
      )
    );

    setError("");
    setSuccess("");
  }

  function addComponent() {
    if (components.length >= 20) {
      setError("You can configure up to 20 components.");
      return;
    }

    setComponents((previous) => [
      ...previous,
      createEmptyComponent(),
    ]);

    setError("");
    setSuccess("");
  }

  function removeComponent(index) {
    setComponents((previous) =>
      previous.filter((_, currentIndex) => currentIndex !== index)
    );

    setError("");
    setSuccess("");
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!scheduleId) {
      setError("Select a scheduled subject first.");
      return;
    }

    const validationError = validateComponents(components);

    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(getComponentsUrl(scheduleId), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          components: getComponentsPayload(components),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save marks components."
        );
      }

      setComponents(
        normalizeComponents(result.data?.components || [])
      );

      setSuccess("Marks components saved successfully.");
    } catch (err) {
      setError(
        err.message || "Unable to save marks components."
      );
    } finally {
      setSaving(false);
    }
  }

  // Bulk selection functions
  function toggleBulkSchedule(id) {
    setBulkSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );

    setBulkMessage("");
    setBulkError("");
  }

  function toggleAllBulkSchedules() {
    const allIds = eligibleSchedules.map((schedule) => schedule.id);

    const allSelected =
      allIds.length > 0 &&
      allIds.every((id) => bulkSelectedIds.includes(id));

    setBulkSelectedIds(allSelected ? [] : allIds);
    setBulkMessage("");
    setBulkError("");
  }

  function updateBulkComponent(index, field, value) {
    setBulkComponents((previous) =>
      previous.map((component, currentIndex) =>
        currentIndex === index
          ? { ...component, [field]: value }
          : component
      )
    );

    setBulkError("");
    setBulkMessage("");
  }

  function addBulkComponent() {
    if (bulkComponents.length >= 20) {
      setBulkError("You can configure up to 20 components.");
      return;
    }

    setBulkComponents((previous) => [
      ...previous,
      createEmptyComponent(),
    ]);

    setBulkError("");
  }

  function removeBulkComponent(index) {
    setBulkComponents((previous) =>
      previous.filter((_, currentIndex) => currentIndex !== index)
    );

    setBulkError("");
  }

  async function handleBulkSave() {
    setBulkError("");
    setBulkMessage("");

    if (!canManage) {
      setBulkError("You do not have permission to configure components.");
      return;
    }

    if (bulkSelectedIds.length === 0) {
      setBulkError("Select at least one scheduled subject.");
      return;
    }

    const validationError = validateComponents(bulkComponents);

    if (validationError) {
      setBulkError(validationError);
      return;
    }

    const selectedSchedules = eligibleSchedules.filter((schedule) =>
      bulkSelectedIds.includes(schedule.id)
    );

    if (selectedSchedules.length !== bulkSelectedIds.length) {
      setBulkError(
        "One or more selected schedules are no longer available. Refresh the page and try again."
      );
      return;
    }

    const confirmed = window.confirm(
      `Apply this marks configuration to ${selectedSchedules.length} selected subject(s)? Existing configurations will be replaced.`
    );

    if (!confirmed) return;

    try {
      setBulkSaving(true);

      // Check every selected schedule before changing anything.
      const checks = await Promise.all(
        selectedSchedules.map(async (schedule) => {
          const response = await fetch(
            getComponentsUrl(schedule.id),
            { cache: "no-store" }
          );

          const result = await response.json();

          if (!response.ok || !result.success) {
            throw new Error(
              result.message ||
                `Unable to check ${getScheduleLabel(schedule)}.`
            );
          }

          if (result.data?.locked) {
            throw new Error(
              `${getScheduleLabel(schedule)} is locked. No bulk changes were made.`
            );
          }

          return {
            schedule,
            hasExistingComponents:
              (result.data?.components || []).length > 0,
          };
        })
      );

      const existingCount = checks.filter(
        (item) => item.hasExistingComponents
      ).length;

      if (existingCount > 0) {
        const overwriteConfirmed = window.confirm(
          `${existingCount} selected subject(s) already have components. Continue and replace those configurations too?`
        );

        if (!overwriteConfirmed) {
          setBulkMessage("Bulk configuration cancelled. No changes were made.");
          return;
        }
      }

      const payload = {
        components: getComponentsPayload(bulkComponents),
      };

      let savedCount = 0;
      const failedSchedules = [];

      // Use the existing individual API endpoint for each schedule.
      for (const item of checks) {
        try {
          const response = await fetch(
            getComponentsUrl(item.schedule.id),
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify(payload),
            }
          );

          const result = await response.json();

          if (!response.ok || !result.success) {
            throw new Error(
              result.message || "Unable to save components."
            );
          }

          savedCount += 1;
        } catch (err) {
          failedSchedules.push({
            label: getScheduleLabel(item.schedule),
            message: err.message,
          });
        }
      }

      if (failedSchedules.length === 0) {
        setBulkMessage(
          `Successfully saved the marks configuration for all ${savedCount} selected subjects.`
        );

        // Refresh the individual editor if its subject was updated.
        if (bulkSelectedIds.includes(scheduleId)) {
          await loadComponents(scheduleId);
          setSuccess("Marks components saved successfully.");
        }
      } else {
        setBulkError(
          `Saved ${savedCount} subject(s), but ${failedSchedules.length} subject(s) could not be updated: ${failedSchedules
            .map((item) => item.label)
            .join("; ")}.`
        );
      }
    } catch (err) {
      setBulkError(
        err.message || "Unable to apply bulk marks configuration."
      );
    } finally {
      setBulkSaving(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <ClipboardList size={20} />
          </div>

          <div>
            <h2 className="text-base font-bold text-slate-900">
              Subject-wise Marks Components
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Configure written, MCQ, practical, and other assessment
              components for your scheduled subjects.
            </p>
          </div>
        </div>

        {locked && (
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
            <LockKeyhole size={13} />
            Locked
          </span>
        )}
      </div>

      <div className="space-y-5 p-5">
        {/* BULK CONFIGURATION */}
        {canManage && schedules.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-blue-200">
            <button
              type="button"
              onClick={() => setBulkExpanded((previous) => !previous)}
              className="flex w-full items-center justify-between gap-3 bg-blue-50/70 p-4 text-left transition hover:bg-blue-50"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-blue-700 shadow-sm">
                  <Users size={19} />
                </div>

                <div>
                  <p className="text-sm font-bold text-blue-950">
                    Bulk Configure Multiple Subjects
                  </p>
                  <p className="mt-1 text-xs text-blue-700">
                    Apply one marks structure to multiple subjects together.
                  </p>
                </div>
              </div>

              <span className="text-xs font-bold text-blue-700">
                {bulkExpanded ? "Hide" : "Open"}
              </span>
            </button>

            {bulkExpanded && (
              <div className="space-y-5 border-t border-blue-100 p-4">
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Select scheduled subjects
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Select the subjects that should share the same marks structure.
                      </p>
                    </div>

                    <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">
                      {bulkSelectedIds.length} selected
                    </span>
                  </div>

                  <label className="mb-3 flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={
                        eligibleSchedules.length > 0 &&
                        eligibleSchedules.every((schedule) =>
                          bulkSelectedIds.includes(schedule.id)
                        )
                      }
                      onChange={toggleAllBulkSchedules}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                    />
                    Select all available subjects
                  </label>

                  <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">
                    {schedules.map((schedule) => {
                      const isCancelled =
                        String(schedule.status || "").toLowerCase() ===
                        "cancelled";

                      return (
                        <label
                          key={schedule.id}
                          className={`flex items-start gap-3 rounded-lg border p-3 ${
                            isCancelled
                              ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-50"
                              : bulkSelectedIds.includes(schedule.id)
                                ? "cursor-pointer border-blue-300 bg-blue-50/60"
                                : "cursor-pointer border-slate-100 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={bulkSelectedIds.includes(schedule.id)}
                            disabled={isCancelled || bulkSaving}
                            onChange={() =>
                              toggleBulkSchedule(schedule.id)
                            }
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                          />

                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold text-slate-800">
                              {schedule.subjectName || "Subject"}
                            </span>

                            <span className="mt-1 block text-[11px] text-slate-500">
                              {schedule.className || "Class"}
                              {schedule.sectionName
                                ? ` · ${schedule.sectionName}`
                                : ""}
                              {" · "}
                              {schedule.examDate
                                ? String(schedule.examDate).slice(0, 10)
                                : "Date not set"}
                            </span>

                            {isCancelled && (
                              <span className="mt-1 block text-[10px] font-semibold text-red-600">
                                Cancelled schedule
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Shared component structure
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Configure these components once for all selected subjects.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={addBulkComponent}
                      disabled={
                        bulkSaving || bulkComponents.length >= 20
                      }
                      className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                    >
                      <Plus size={14} />
                      Add component
                    </button>
                  </div>

                  <div className="space-y-3">
                    {bulkComponents.map((component, index) => (
                      <div
                        key={`bulk-${index}`}
                        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(100px,1fr)_minmax(100px,1fr)_auto] sm:items-end"
                      >
                        <div>
                          <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                            Component name
                          </label>

                          <input
                            value={component.name}
                            onChange={(event) =>
                              updateBulkComponent(
                                index,
                                "name",
                                event.target.value
                              )
                            }
                            maxLength={100}
                            placeholder="e.g. Written"
                            disabled={bulkSaving}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                            Full marks
                          </label>

                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={component.fullMarks}
                            onChange={(event) =>
                              updateBulkComponent(
                                index,
                                "fullMarks",
                                event.target.value
                              )
                            }
                            disabled={bulkSaving}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                            Pass marks
                          </label>

                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={component.passMarks}
                            onChange={(event) =>
                              updateBulkComponent(
                                index,
                                "passMarks",
                                event.target.value
                              )
                            }
                            disabled={bulkSaving}
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => removeBulkComponent(index)}
                          disabled={bulkSaving}
                          aria-label="Remove component"
                          className="flex h-10 items-center justify-center gap-2 rounded-lg border border-red-100 px-3 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 size={15} />
                          <span className="sm:hidden">Remove</span>
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">
                        Active components
                      </p>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        {bulkActiveComponents.length}
                      </p>
                    </div>

                    <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
                      <p className="text-[11px] text-blue-700">
                        Total full marks
                      </p>
                      <p className="mt-1 text-xl font-bold text-blue-900">
                        {bulkTotalFullMarks}
                      </p>
                    </div>

                    <div className="col-span-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 sm:col-span-1">
                      <p className="text-[11px] text-emerald-700">
                        Total pass marks
                      </p>
                      <p className="mt-1 text-xl font-bold text-emerald-900">
                        {bulkTotalPassMarks}
                      </p>
                    </div>
                  </div>
                </div>

                {bulkError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                  >
                    <AlertCircle size={16} className="mt-0.5 shrink-0" />
                    <span>{bulkError}</span>
                  </div>
                )}

                {bulkMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700"
                  >
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                    <span>{bulkMessage}</span>
                  </div>
                )}

                <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-slate-500">
                    Existing component configurations will be replaced only after confirmation.
                  </p>

                  <button
                    type="button"
                    onClick={handleBulkSave}
                    disabled={
                      bulkSaving ||
                      bulkSelectedIds.length === 0 ||
                      !bulkComponents.length
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {bulkSaving ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Copy size={16} />
                    )}

                    {bulkSaving
                      ? "Applying configuration..."
                      : `Apply to ${bulkSelectedIds.length} selected subjects`}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* INDIVIDUAL CONFIGURATION */}
        <div>
          <label
            htmlFor="marks-schedule"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Configure one subject individually
          </label>

          <select
            id="marks-schedule"
            value={scheduleId}
            onChange={(event) => setScheduleId(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Choose a subject schedule</option>

            {schedules.map((schedule) => (
              <option key={schedule.id} value={schedule.id}>
                {getScheduleLabel(schedule)}
              </option>
            ))}
          </select>

          {schedules.length === 0 && (
            <p className="mt-2 text-xs text-amber-700">
              Create an examination schedule before configuring marks components.
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
          >
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {!scheduleId ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-10 text-center">
            <ClipboardList
              size={26}
              className="mx-auto text-slate-300"
            />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Select a subject to get started
            </p>
            <p className="mt-1 text-xs text-slate-500">
              You can configure one subject individually or use bulk configuration above.
            </p>
          </div>
        ) : loading ? (
          <div className="flex min-h-36 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2
              size={18}
              className="animate-spin text-blue-600"
            />
            Loading components...
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
              <p className="text-xs font-semibold text-blue-800">
                Selected subject
              </p>

              <p className="mt-1 text-sm font-bold text-slate-900">
                {selectedSchedule?.subjectName || "Subject"}
              </p>

              <p className="mt-1 text-xs text-slate-600">
                {selectedSchedule?.className || ""}
                {selectedSchedule?.sectionName
                  ? ` · ${selectedSchedule.sectionName}`
                  : ""}
              </p>
            </div>

            {locked ? (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <LockKeyhole
                  size={19}
                  className="mt-0.5 shrink-0 text-amber-700"
                />

                <div>
                  <p className="text-sm font-bold text-amber-900">
                    Components are locked
                  </p>

                  <p className="mt-1 text-xs leading-5 text-amber-800">
                    Marks entry has started or this examination has reached a locked status. Existing components are displayed for reference.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Component configuration
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      Add each assessment component and its marks.
                    </p>
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={addComponent}
                      disabled={components.length >= 20}
                      className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-50"
                    >
                      <Plus size={15} />
                      Add component
                    </button>
                  )}
                </div>

                {components.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                      No components configured
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Add the first component to configure marks.
                    </p>

                    {canManage && (
                      <button
                        type="button"
                        onClick={addComponent}
                        className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        Add first component
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {components.map((component, index) => (
                      <div
                        key={component.id || `new-${index}`}
                        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(100px,1fr)_minmax(100px,1fr)_auto] sm:items-end"
                      >
                        <div>
                          <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                            Component name
                          </label>

                          <input
                            value={component.name}
                            onChange={(event) =>
                              updateComponent(
                                index,
                                "name",
                                event.target.value
                              )
                            }
                            maxLength={100}
                            placeholder="e.g. Written"
                            required
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                            Full marks
                          </label>

                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={component.fullMarks}
                            onChange={(event) =>
                              updateComponent(
                                index,
                                "fullMarks",
                                event.target.value
                              )
                            }
                            required
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[11px] font-semibold text-slate-600">
                            Pass marks
                          </label>

                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={component.passMarks}
                            onChange={(event) =>
                              updateComponent(
                                index,
                                "passMarks",
                                event.target.value
                              )
                            }
                            required
                            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => removeComponent(index)}
                          aria-label={`Remove ${component.name || "component"}`}
                          className="flex h-10 items-center justify-center gap-2 rounded-lg border border-red-100 px-3 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                        >
                          <Trash2 size={15} />
                          <span className="sm:hidden">Remove</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Active components
                    </p>

                    <p className="mt-1 text-xl font-bold text-slate-900">
                      {activeComponents.length}
                    </p>
                  </div>

                  <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
                    <p className="text-[11px] font-medium text-blue-700">
                      Total full marks
                    </p>

                    <p className="mt-1 text-xl font-bold text-blue-900">
                      {totalFullMarks}
                    </p>
                  </div>

                  <div className="col-span-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 sm:col-span-1">
                    <p className="text-[11px] font-medium text-emerald-700">
                      Total pass marks
                    </p>

                    <p className="mt-1 text-xl font-bold text-emerald-900">
                      {totalPassMarks}
                    </p>
                  </div>
                </div>

                {canManage && (
                  <div className="flex justify-end border-t border-slate-100 pt-4">
                    <button
                      type="submit"
                      disabled={saving || components.length === 0}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2
                          size={16}
                          className="animate-spin"
                        />
                      ) : (
                        <Save size={16} />
                      )}

                      {saving ? "Saving..." : "Save components"}
                    </button>
                  </div>
                )}
              </form>
            )}
          </>
        )}
      </div>
    </section>
  );
}
