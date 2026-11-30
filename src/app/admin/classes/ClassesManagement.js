
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  School,
  Users,
  Layers3,
  Plus,
  Search,
  Pencil,
  Power,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  BookOpen,
  UserRound,
} from "lucide-react";

const initialForm = {
  type: "",
  classId: "",
  numericOrder: "",
  name: "",
  capacity: 50,
  recordId: "",
};

async function readResponse(response) {
  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Something went wrong.");
  }

  return result;
}

export default function ClassesManagement() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedClass, setExpandedClass] = useState(null);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(initialForm);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/academics/classes", {
        cache: "no-store",
      });

      const result = await readResponse(response);
      setClasses(result.data || []);
    } catch (err) {
      setError(err.message || "Unable to load classes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const filteredClasses = useMemo(() => {
    return classes.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.sections?.some((section) =>
          section.name.toLowerCase().includes(search.toLowerCase())
        );

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && item.isActive) ||
        (statusFilter === "inactive" && !item.isActive);

      return matchesSearch && matchesStatus;
    });
  }, [classes, search, statusFilter]);

  const stats = useMemo(() => {
    const sections = classes.flatMap((item) => item.sections || []);

    return {
      totalClasses: classes.length,
      activeClasses: classes.filter((item) => item.isActive).length,
      totalSections: sections.length,
      activeSections: sections.filter((item) => item.isActive).length,
    };
  }, [classes]);

  const availableClassNumbers = [6, 7, 8, 9, 10].filter(
    (number) =>
      !classes.some((item) => item.numericOrder === number)
  );

  function openCreateClass() {
    setError("");
    setSuccess("");
    setForm({
      ...initialForm,
      type: "create-class",
      numericOrder: String(availableClassNumbers[0] || ""),
    });
    setModal(true);
  }

  function openEditClass(item) {
    setError("");
    setSuccess("");
    setForm({
      ...initialForm,
      type: "edit-class",
      recordId: item.id,
      name: item.name,
    });
    setModal(true);
  }

  function openCreateSection(item) {
    setError("");
    setSuccess("");
    setForm({
      ...initialForm,
      type: "create-section",
      classId: item.id,
      capacity: 50,
    });
    setModal(true);
  }

  function openEditSection(classItem, section) {
    setError("");
    setSuccess("");
    setForm({
      ...initialForm,
      type: "edit-section",
      classId: classItem.id,
      recordId: section.id,
      name: section.name,
      capacity: section.capacity,
    });
    setModal(true);
  }

  function closeModal() {
    if (saving) return;
    setModal(false);
    setForm(initialForm);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      let endpoint = "/api/academics/classes";
      let method = "POST";
      let body = {};

      if (form.type === "create-class") {
        body = {
          numericOrder: Number(form.numericOrder),
        };
      }

      if (form.type === "edit-class") {
        method = "PATCH";
        body = {
          classId: form.recordId,
          name: form.name.trim(),
        };
      }

      if (form.type === "create-section") {
        endpoint = "/api/academics/sections";
        body = {
          classId: form.classId,
          name: form.name.trim(),
          capacity: Number(form.capacity),
        };
      }

      if (form.type === "edit-section") {
        endpoint = "/api/academics/sections";
        method = "PATCH";
        body = {
          sectionId: form.recordId,
          name: form.name.trim(),
          capacity: Number(form.capacity),
        };
      }

      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const result = await readResponse(response);

      setSuccess(result.message || "Changes saved successfully.");
      setModal(false);
      setForm(initialForm);
      await loadClasses();
    } catch (err) {
      setError(err.message || "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(type, item) {
    const nextStatus = !item.isActive;

    const message =
      type === "class"
        ? `${nextStatus ? "Activate" : "Deactivate"} ${item.name}?`
        : `${nextStatus ? "Activate" : "Deactivate"} ${item.name}?`;

    if (!window.confirm(message)) return;

    setError("");
    setSuccess("");

    try {
      const endpoint =
        type === "class"
          ? "/api/academics/classes"
          : "/api/academics/sections";

      const body =
        type === "class"
          ? { classId: item.id, isActive: nextStatus }
          : { sectionId: item.id, isActive: nextStatus };

      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const result = await readResponse(response);

      setSuccess(result.message || "Status updated successfully.");
      await loadClasses();
    } catch (err) {
      setError(err.message || "Unable to update status.");
    }
  }

  const isSectionForm =
    form.type === "create-section" ||
    form.type === "edit-section";

  const modalTitle = {
    "create-class": "Add New Class",
    "edit-class": "Edit Class",
    "create-section": "Add Section / Group",
    "edit-section": "Edit Section / Group",
  }[form.type];

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Page heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
              <span>Academics</span>
              <span>/</span>
              <span className="font-medium text-slate-700">
                Classes & Sections
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Classes & Sections
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage academic classes, sections, groups and student capacity.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateClass}
            disabled={availableClassNumbers.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Add Class
          </button>
        </div>

        {/* Notifications */}
        {error && !modal && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <p>{success}</p>
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="ml-auto"
              aria-label="Dismiss notification"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: "Total Classes",
              value: stats.totalClasses,
              icon: School,
              color: "bg-indigo-50 text-indigo-600",
            },
            {
              label: "Active Classes",
              value: stats.activeClasses,
              icon: CheckCircle2,
              color: "bg-emerald-50 text-emerald-600",
            },
            {
              label: "Total Sections / Groups",
              value: stats.totalSections,
              icon: Layers3,
              color: "bg-violet-50 text-violet-600",
            },
            {
              label: "Active Sections / Groups",
              value: stats.activeSections,
              icon: Users,
              color: "bg-amber-50 text-amber-600",
            },
          ].map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className={`rounded-xl p-2.5 ${stat.color}`}>
                    <Icon size={20} />
                  </div>
                  <span className="text-2xl font-bold text-slate-900">
                    {stat.value}
                  </span>
                </div>
                <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm">
                  {stat.label}
                </p>
              </div>
            );
          })}
        </div>

        {/* Class list */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Academic Classes
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Manage classes and their sections or groups.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search classes..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 sm:w-56"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400"
              >
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
                <option value="inactive">Inactive only</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 py-20 text-sm text-slate-500">
              <Loader2 size={20} className="animate-spin" />
              Loading classes...
            </div>
          ) : filteredClasses.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <School size={36} className="mx-auto text-slate-300" />
              <h3 className="mt-3 font-semibold text-slate-800">
                No classes found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {classes.length === 0
                  ? "Start by adding an academic class."
                  : "Try changing your search or status filter."}
              </p>
              {classes.length === 0 && (
                <button
                  type="button"
                  onClick={openCreateClass}
                  disabled={availableClassNumbers.length === 0}
                  className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  Add your first class
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredClasses.map((item) => {
                const expanded = expandedClass === item.id;
                const groupLabel =
                  item.numericOrder >= 9 ? "Groups" : "Sections";

                return (
                  <div key={item.id}>
                    {/* Class row */}
                    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedClass(expanded ? null : item.id)
                        }
                        className="flex min-w-0 items-center gap-3 text-left"
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          <BookOpen size={21} />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-slate-900">
                              {item.name}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                item.isActive
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {item.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>

                          <p className="mt-1 text-xs text-slate-500">
                            {item.sections?.length || 0}{" "}
                            {groupLabel.toLowerCase()}
                          </p>
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <button
                          type="button"
                          onClick={() => openCreateSection(item)}
                          disabled={!item.isActive}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus size={15} />
                          Add {item.numericOrder >= 9 ? "Group" : "Section"}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditClass(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleStatus("class", item)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                            item.isActive
                              ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          <Power size={14} />
                          {item.isActive ? "Deactivate" : "Activate"}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedClass(expanded ? null : item.id)
                          }
                          className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          aria-label={expanded ? "Collapse class" : "Expand class"}
                        >
                          {expanded ? (
                            <ChevronUp size={19} />
                          ) : (
                            <ChevronDown size={19} />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Sections / groups */}
                    {expanded && (
                      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:px-6">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <div>
                            <h4 className="text-sm font-semibold text-slate-800">
                              {groupLabel}
                            </h4>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Manage names, capacity and status.
                            </p>
                          </div>
                        </div>

                        {item.sections?.length ? (
                          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                            {item.sections.map((section) => (
                              <div
                                key={section.id}
                                className="rounded-xl border border-slate-200 bg-white p-4"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                                      <UserRound size={17} />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-semibold text-slate-900">
                                        {section.name}
                                      </p>
                                      <p className="mt-0.5 text-xs text-slate-500">
                                        Capacity: {section.capacity} students
                                      </p>
                                    </div>
                                  </div>

                                  <span
                                    className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${
                                      section.isActive
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-slate-100 text-slate-500"
                                    }`}
                                  >
                                    {section.isActive ? "Active" : "Inactive"}
                                  </span>
                                </div>

                                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openEditSection(item, section)
                                    }
                                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                  >
                                    <Pencil size={13} />
                                    Edit
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleStatus("section", section)
                                    }
                                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                                      section.isActive
                                        ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                        : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                    }`}
                                  >
                                    <Power size={13} />
                                    {section.isActive ? "Deactivate" : "Activate"}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center">
                            <Layers3
                              size={26}
                              className="mx-auto text-slate-300"
                            />
                            <p className="mt-2 text-sm font-medium text-slate-700">
                              No {groupLabel.toLowerCase()} added yet
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Add a {item.numericOrder >= 9 ? "group" : "section"} to this class.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <p className="text-xs leading-5 text-slate-400">
          Records are deactivated instead of permanently deleted to protect
          historical student, attendance, examination and assignment data.
        </p>
      </div>

      {/* Create / Edit modal */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="my-auto w-full max-w-lg rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {modalTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Enter the information below.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
              {error && (
                <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              )}

              {form.type === "create-class" && (
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Class number
                  </label>
                  <select
                    required
                    value={form.numericOrder}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        numericOrder: event.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  >
                    {availableClassNumbers.map((number) => (
                      <option key={number} value={number}>
                        Class {number}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-slate-500">
                    Class names can be edited after creation.
                  </p>
                </div>
              )}

              {(form.type === "edit-class" ||
                form.type === "create-section" ||
                form.type === "edit-section") && (
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    {isSectionForm
                      ? "Section / Group name"
                      : "Class name"}
                  </label>
                  <input
                    required
                    autoFocus
                    maxLength={isSectionForm ? 50 : 100}
                    value={form.name}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        name: event.target.value,
                      })
                    }
                    placeholder={
                      isSectionForm
                        ? "Enter section or group name"
                        : "Enter class name"
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              )}

              {isSectionForm && (
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Student capacity
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="1000"
                    value={form.capacity}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        capacity: event.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Allowed capacity: 1 to 1000 students.
                  </p>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    saving ||
                    (form.type === "create-class" &&
                      !form.numericOrder)
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
