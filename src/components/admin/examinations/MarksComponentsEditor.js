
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
} from "lucide-react";

function createEmptyComponent() {
  return {
    name: "",
    fullMarks: "0",
    passMarks: "0",
    isActive: true,
  };
}

export default function MarksComponentsEditor({
  examinationId,
  schedules = [],
  canManage = false,
}) {
  const [scheduleId, setScheduleId] = useState("");
  const [components, setComponents] = useState([]);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedSchedule = useMemo(
    () =>
      schedules.find(
        (schedule) => schedule.id === scheduleId
      ),
    [schedules, scheduleId]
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

  async function loadComponents(id) {
    if (!id) return;

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const response = await fetch(
        `/api/examinations/${encodeURIComponent(
          examinationId
        )}/schedules/${encodeURIComponent(id)}/components`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load marks components."
        );
      }

      const data = result.data || {};

      setComponents(
        (data.components || []).map((item) => ({
          id: item.id,
          name: item.name || "",
          fullMarks: String(item.fullMarks ?? 0),
          passMarks: String(item.passMarks ?? 0),
          isActive: item.isActive !== false,
        }))
      );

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

    if (components.length === 0) {
      setError("Add at least one marks component.");
      return;
    }

    for (const component of components) {
      if (!component.name.trim()) {
        setError("Every component must have a name.");
        return;
      }

      const fullMarks = Number(component.fullMarks);
      const passMarks = Number(component.passMarks);

      if (
        !Number.isInteger(fullMarks) ||
        fullMarks < 1
      ) {
        setError(
          `Enter valid full marks for ${component.name}.`
        );
        return;
      }

      if (
        !Number.isInteger(passMarks) ||
        passMarks < 0 ||
        passMarks > fullMarks
      ) {
        setError(
          `Pass marks for ${component.name} must be between 0 and its full marks.`
        );
        return;
      }
    }

    if (activeComponents.length === 0) {
      setError("At least one component must be active.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(
        `/api/examinations/${encodeURIComponent(
          examinationId
        )}/schedules/${encodeURIComponent(scheduleId)}/components`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            components: components.map((component) => ({
              name: component.name.trim(),
              fullMarks: Number(component.fullMarks),
              passMarks: Number(component.passMarks),
              isActive: component.isActive !== false,
            })),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save marks components."
        );
      }

      setComponents(
        (result.data?.components || []).map((item) => ({
          id: item.id,
          name: item.name || "",
          fullMarks: String(item.fullMarks ?? 0),
          passMarks: String(item.passMarks ?? 0),
          isActive: item.isActive !== false,
        }))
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
              Configure written, MCQ, practical, and other
              assessment components for each scheduled subject.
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
        <div>
          <label
            htmlFor="marks-schedule"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Select scheduled subject
          </label>

          <select
            id="marks-schedule"
            value={scheduleId}
            onChange={(event) =>
              setScheduleId(event.target.value)
            }
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Choose a subject schedule</option>

            {schedules.map((schedule) => (
              <option key={schedule.id} value={schedule.id}>
                {schedule.className || "Class"}{" "}
                {schedule.sectionName
                  ? `- ${schedule.sectionName}`
                  : ""}{" "}
                · {schedule.subjectName || "Subject"} ·{" "}
                {schedule.examDate
                  ? String(schedule.examDate).slice(0, 10)
                  : ""}
              </option>
            ))}
          </select>

          {schedules.length === 0 && (
            <p className="mt-2 text-xs text-amber-700">
              Create an examination schedule before configuring
              marks components.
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
              Each scheduled subject has its own marks configuration.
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
                    Marks entry has started or this examination
                    has reached a locked status. Existing
                    components are displayed for reference.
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
