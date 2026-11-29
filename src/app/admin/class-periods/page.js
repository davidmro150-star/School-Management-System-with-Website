
"use client";

import { useCallback, useEffect, useState } from "react";

const initialForm = {
  name: "",
  startTime: "08:00",
  endTime: "08:45",
  periodType: "class",
  sortOrder: 1,
};

export default function ClassPeriodsPage() {
  const [periods, setPeriods] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPeriods = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/class-periods");
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load periods.");
      }

      setPeriods(result.data || []);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPeriods();
  }, [loadPeriods]);

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function resetForm() {
    setForm({
      ...initialForm,
      sortOrder: periods.length + 1,
    });
    setEditingId(null);
  }

  function handleEdit(period) {
    setForm({
      name: period.name || "",
      startTime: period.startTime || "08:00",
      endTime: period.endTime || "08:45",
      periodType: period.periodType || "class",
      sortOrder: period.sortOrder || 1,
    });

    setEditingId(period.id);
    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (form.endTime <= form.startTime) {
      setError("End time must be later than start time.");
      return;
    }

    try {
      setSaving(true);

      const url = editingId
        ? `/api/class-periods/${editingId}`
        : "/api/class-periods";

      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          sortOrder: Number(form.sortOrder),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save period.");
      }

      setSuccess(
        editingId
          ? "Period updated successfully."
          : "Period created successfully."
      );

      resetForm();
      await loadPeriods();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(period) {
    const action = period.isActive ? "deactivate" : "activate";

    if (!window.confirm(`Are you sure you want to ${action} this period?`)) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/class-periods/${period.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isActive: !period.isActive,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update status.");
      }

      setSuccess(`Period ${action}d successfully.`);
      await loadPeriods();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    }
  }

  async function handleDelete(period) {
    if (
      !window.confirm(
        `Delete "${period.name}" permanently? This is only possible if the period is not used in any class routine.`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/class-periods/${period.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to delete period.");
      }

      setSuccess("Period deleted successfully.");

      if (editingId === period.id) {
        resetForm();
      }

      await loadPeriods();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    }
  }

  const activeCount = periods.filter((period) => period.isActive).length;
  const classCount = periods.filter(
    (period) => period.periodType === "class"
  ).length;
  const breakCount = periods.filter(
    (period) => period.periodType === "break"
  ).length;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Academics / Class Routine
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
            Period Management
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage class periods, break times, and their daily order.
          </p>
        </div>

        <button
          type="button"
          onClick={loadPeriods}
          disabled={loading}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Messages */}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {success}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Periods", value: periods.length },
          { label: "Active Periods", value: activeCount },
          { label: "Class Periods", value: classCount },
          { label: "Breaks", value: breakCount },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-sm text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Add / Edit Form */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-900">
            {editingId ? "Edit Period" : "Add New Period"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Add a class period or a break with its starting and ending time.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="periodName"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Period Name *
              </label>
              <input
                id="periodName"
                type="text"
                required
                maxLength={100}
                value={form.name}
                onChange={(event) => updateForm("name", event.target.value)}
                placeholder="Example: First Period"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="periodType"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Type *
              </label>
              <select
                id="periodType"
                value={form.periodType}
                onChange={(event) =>
                  updateForm("periodType", event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                <option value="class">Class Period</option>
                <option value="break">Break</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sortOrder"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Display Order *
              </label>
              <input
                id="sortOrder"
                type="number"
                min="1"
                required
                value={form.sortOrder}
                onChange={(event) =>
                  updateForm("sortOrder", event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="startTime"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Start Time *
              </label>
              <input
                id="startTime"
                type="time"
                required
                value={form.startTime}
                onChange={(event) =>
                  updateForm("startTime", event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="endTime"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                End Time *
              </label>
              <input
                id="endTime"
                type="time"
                required
                value={form.endTime}
                onChange={(event) =>
                  updateForm("endTime", event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Period"
                  : "Add Period"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Period List */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-900">All Periods</h2>
          <p className="mt-1 text-sm text-slate-500">
            Periods are displayed according to their display order.
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading periods...
          </div>
        ) : periods.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-slate-700">
              No periods have been added yet.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Use the form above to add your first class period or break.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Period Name</th>
                    <th className="px-5 py-3">Time</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...periods]
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((period) => (
                      <tr key={period.id} className="hover:bg-slate-50">
                        <td className="px-5 py-4 font-medium text-slate-600">
                          {period.sortOrder}
                        </td>
                        <td className="px-5 py-4 font-semibold text-slate-900">
                          {period.name}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                          {period.startTime} – {period.endTime}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              period.periodType === "break"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-indigo-100 text-indigo-700"
                            }`}
                          >
                            {period.periodType === "break" ? "Break" : "Class"}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              period.isActive
                                ? "bg-green-100 text-green-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {period.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(period)}
                              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(period)}
                              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              {period.isActive ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(period)}
                              className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 p-4 md:hidden">
              {[...periods]
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((period) => (
                  <div
                    key={period.id}
                    className="rounded-lg border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {period.name}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                          {period.startTime} – {period.endTime}
                        </p>
                      </div>
                      <span className="text-xs text-slate-500">
                        Order: {period.sortOrder}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                        {period.periodType === "break" ? "Break" : "Class"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs ${
                          period.isActive
                            ? "bg-green-100 text-green-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {period.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => handleEdit(period)}
                        className="rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(period)}
                        className="rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                      >
                        {period.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(period)}
                        className="rounded-md border border-red-200 px-3 py-2 text-xs font-semibold text-red-600"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
