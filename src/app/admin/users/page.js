
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Archive,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock3,
  LoaderCircle,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldCheck,
  UserCog,
  Users,
  X,
  Save,
} from "lucide-react";

const ROLE_OPTIONS = [
  { value: "all", label: "All roles" },
  { value: "principal", label: "Principal" },
  { value: "teacher", label: "Teacher" },
  { value: "student", label: "Student" },
  { value: "accountant", label: "Accountant" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const ROLE_STYLES = {
  superAdmin: "bg-violet-50 text-violet-700 ring-violet-600/10",
  principal: "bg-blue-50 text-blue-700 ring-blue-600/10",
  teacher: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
  student: "bg-amber-50 text-amber-700 ring-amber-600/10",
  accountant: "bg-cyan-50 text-cyan-700 ring-cyan-600/10",
};

const ROLE_LABELS = {
  superAdmin: "Super Admin",
  principal: "Principal",
  teacher: "Teacher",
  student: "Student",
  accountant: "Accountant",
};

function getInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "U"
  );
}

function formatDate(dateValue) {
  if (!dateValue) return "—";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function RoleBadge({ role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
        ROLE_STYLES[role] || "bg-slate-100 text-slate-600 ring-slate-500/10"
      }`}
    >
      {ROLE_LABELS[role] || "Unassigned"}
    </span>
  );
}

function StatusBadge({ banned }) {
  const active = banned !== true;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
        active
          ? "bg-emerald-50 text-emerald-700"
          : "bg-rose-50 text-rose-700"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? "bg-emerald-500" : "bg-rose-500"
        }`}
      />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function SummaryCard({ title, value, description, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">{description}</p>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Icon size={19} />
        </div>
      </div>
    </div>
  );
}

function UserAvatar({ name }) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 to-indigo-100 text-xs font-bold text-blue-700">
      {getInitials(name)}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-slate-500">
      <LoaderCircle size={26} className="animate-spin text-blue-600" />
      <p className="text-sm">Loading user accounts...</p>
    </div>
  );
}

function EmptyState({ hasFilters, onClear }) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Users size={25} />
      </div>

      <h3 className="mt-4 text-sm font-bold text-slate-800">
        No user accounts found
      </h3>

      <p className="mt-2 max-w-sm text-xs leading-6 text-slate-500">
        {hasFilters
          ? "Try changing your search or filters to find the account."
          : "There are no user accounts to display yet."}
      </p>

      {hasFilters && (
        <button
          type="button"
          onClick={onClear}
          className="mt-4 text-xs font-semibold text-blue-600 hover:text-blue-700"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

function ActionButton({
  onClick,
  disabled,
  loading,
  icon: Icon,
  children,
  variant = "default",
}) {
  const styles = {
    default:
      "border-slate-200 text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700",
    success:
      "border-emerald-200 text-emerald-700 hover:bg-emerald-50",
    warning:
      "border-amber-200 text-amber-700 hover:bg-amber-50",
    danger:
      "border-rose-200 text-rose-700 hover:bg-rose-50",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border bg-white px-2.5 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]}`}
    >
      {loading ? (
        <LoaderCircle size={13} className="animate-spin" />
      ) : (
        <Icon size={13} />
      )}
      {children}
    </button>
  );
}

export default function UserManagementPage() {
  const [users, setUsers] = useState([]);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);

  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [actionLoading, setActionLoading] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });

      if (search) params.set("search", search);
      if (role !== "all") params.set("role", role);
      if (status !== "all") params.set("status", status);

      const response = await fetch(`/api/users?${params.toString()}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load user accounts."
        );
      }

      setUsers(Array.isArray(result.data) ? result.data : []);

      setPagination((current) => ({
        ...current,
        ...(result.pagination || {}),
      }));
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, search, role, status]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearch = (event) => {
    event.preventDefault();
    setPagination((current) => ({ ...current, page: 1 }));
    setSearch(searchInput.trim());
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setRole("all");
    setStatus("all");
    setPagination((current) => ({ ...current, page: 1 }));
  };

  const changeRole = (value) => {
    setRole(value);
    setPagination((current) => ({ ...current, page: 1 }));
  };

  const changeStatus = (value) => {
    setStatus(value);
    setPagination((current) => ({ ...current, page: 1 }));
  };

  const changePage = (nextPage) => {
    setPagination((current) => ({
      ...current,
      page: nextPage,
    }));
  };

  const openEditModal = (item) => {
    setEditingUser(item);
    setEditForm({
      name: item.name || "",
      email: item.email || "",
    });
    setNotice(null);
  };

  const closeEditModal = () => {
    if (savingEdit) return;

    setEditingUser(null);
    setEditForm({ name: "", email: "" });
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();

    if (!editingUser) return;

    const name = editForm.name.trim();
    const email = editForm.email.trim().toLowerCase();

    if (name.length < 2 || name.length > 100) {
      setNotice({
        type: "error",
        message: "Name must contain between 2 and 100 characters.",
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNotice({
        type: "error",
        message: "Please enter a valid email address.",
      });
      return;
    }

    setSavingEdit(true);
    setNotice(null);

    try {
      const response = await fetch(`/api/users/${editingUser.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, email }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update this user.");
      }

      setEditingUser(null);
      setEditForm({ name: "", email: "" });

      setNotice({
        type: "success",
        message: result.message || "User updated successfully.",
      });

      await fetchUsers();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Unable to update this user.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (item) => {
    if (item.role === "superAdmin") {
      setNotice({
        type: "error",
        message: "Super Admin accounts cannot be changed here.",
      });
      return;
    }

    const isActive = item.banned !== true;
    const nextStatus = isActive ? "inactive" : "active";

    const confirmed = window.confirm(
      isActive
        ? `Deactivate ${item.name}'s account? They will no longer be able to sign in.`
        : `Activate ${item.name}'s account? They will be able to sign in again.`
    );

    if (!confirmed) return;

    setActionLoading(`${item.id}-status`);
    setNotice(null);

    try {
      const response = await fetch(`/api/users/${item.id}/status`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to change account status."
        );
      }

      setNotice({
        type: "success",
        message: result.message || "Account status updated.",
      });

      await fetchUsers();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Unable to change account status.",
      });
    } finally {
      setActionLoading("");
    }
  };

  const handleArchive = async (item) => {
    if (item.role === "superAdmin") {
      setNotice({
        type: "error",
        message: "Super Admin accounts cannot be archived.",
      });
      return;
    }

    const confirmed = window.confirm(
      `Archive ${item.name}'s account?\n\nThis will deactivate the account and remove it from the active user directory. Historical records will be preserved.`
    );

    if (!confirmed) return;

    setActionLoading(`${item.id}-archive`);
    setNotice(null);

    try {
      const response = await fetch(`/api/users/${item.id}/archive`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to archive this account.");
      }

      setNotice({
        type: "success",
        message: result.message || "User account archived successfully.",
      });

      await fetchUsers();
    } catch (err) {
      setNotice({
        type: "error",
        message: err.message || "Unable to archive this account.",
      });
    } finally {
      setActionLoading("");
    }
  };

  const hasFilters =
    Boolean(search) || role !== "all" || status !== "all";

  const activeOnPage = users.filter(
    (item) => item.banned !== true
  ).length;

  const inactiveOnPage = users.filter(
    (item) => item.banned === true
  ).length;

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      {/* Page heading */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-medium text-slate-400">
            <span>Administration</span>
            <span>/</span>
            <span className="text-blue-600">User Management</span>
          </div>

          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            User Management
          </h2>

          <p className="mt-1.5 max-w-xl text-xs leading-5 text-slate-500 sm:text-sm">
            Create and manage school user accounts, roles and access.
          </p>
        </div>

        <Link
          href="/admin/users/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-100"
        >
          <Plus size={17} />
          Create New User
        </Link>
      </section>

      {/* Notice messages */}
      {notice && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl border p-4 ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          ) : (
            <CircleAlert size={18} className="mt-0.5 shrink-0" />
          )}

          <p className="min-w-0 flex-1 text-xs leading-5">
            {notice.message}
          </p>

          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="shrink-0 opacity-70 hover:opacity-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Matching Accounts"
          value={pagination.total.toLocaleString("en-BD")}
          description="Accounts matching current filters"
          icon={Users}
        />

        <SummaryCard
          title="Accounts on This Page"
          value={users.length.toLocaleString("en-BD")}
          description={`Page ${pagination.page} of ${Math.max(
            pagination.totalPages,
            1
          )}`}
          icon={UserCog}
        />

        <SummaryCard
          title="Active on This Page"
          value={activeOnPage.toLocaleString("en-BD")}
          description="Not marked as banned"
          icon={CircleCheck}
        />

        <SummaryCard
          title="Inactive on This Page"
          value={inactiveOnPage.toLocaleString("en-BD")}
          description="Marked as banned"
          icon={Clock3}
        />
      </section>

      {/* Directory */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                All User Accounts
              </h3>
              <p className="mt-1 text-[11px] text-slate-500">
                Search and filter accounts by role or status.
              </p>
            </div>

            <form
              onSubmit={handleSearch}
              className="flex w-full flex-col gap-2 sm:flex-row xl:max-w-[560px]"
            >
              <div className="relative min-w-0 flex-1">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="search"
                  value={searchInput}
                  onChange={(event) =>
                    setSearchInput(event.target.value)
                  }
                  placeholder="Search name or email..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-9 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                />

                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear search input"
                    onClick={() => setSearchInput("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Search size={14} />
                Search
              </button>
            </form>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <div className="relative min-w-0 sm:w-48">
              <select
                value={role}
                onChange={(event) => changeRole(event.target.value)}
                aria-label="Filter by role"
                className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-9 text-xs font-medium text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>

            <div className="relative min-w-0 sm:w-48">
              <select
                value={status}
                onChange={(event) => changeStatus(event.target.value)}
                aria-label="Filter by account status"
                className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-9 text-xs font-medium text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X size={14} />
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Error state */}
        {error && (
          <div className="m-4 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <CircleAlert
                size={18}
                className="mt-0.5 shrink-0 text-rose-600"
              />
              <div>
                <p className="text-xs font-semibold text-rose-800">
                  Unable to load user accounts
                </p>
                <p className="mt-1 text-xs text-rose-700">{error}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchUsers}
              className="min-h-9 shrink-0 rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              Try again
            </button>
          </div>
        )}

        {/* Loading and empty states */}
        {loading ? (
          <LoadingState />
        ) : error ? null : users.length === 0 ? (
          <EmptyState
            hasFilters={hasFilters}
            onClear={clearFilters}
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1150px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80">
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      User
                    </th>
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Role
                    </th>
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Status
                    </th>
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Email Verification
                    </th>
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Created
                    </th>
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {users.map((item) => {
                    const protectedAccount = item.role === "superAdmin";
                    const busy = actionLoading.startsWith(`${item.id}-`);

                    return (
                      <tr
                        key={item.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-4">
                          <div className="flex min-w-0 items-center gap-3">
                            <UserAvatar name={item.name} />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-800">
                                {item.name}
                              </p>
                              <p className="mt-1 truncate text-[11px] text-slate-500">
                                {item.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <RoleBadge role={item.role} />
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge banned={item.banned} />
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`text-[11px] font-medium ${
                              item.emailVerified
                                ? "text-emerald-700"
                                : "text-amber-700"
                            }`}
                          >
                            {item.emailVerified
                              ? "Verified"
                              : "Not verified"}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-[11px] text-slate-500">
                          {formatDate(item.createdAt)}
                        </td>

                        <td className="px-5 py-4">
                          {protectedAccount ? (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-violet-700">
                              <ShieldCheck size={14} />
                              Protected
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <ActionButton
                                icon={Pencil}
                                onClick={() => openEditModal(item)}
                                disabled={busy || Boolean(actionLoading)}
                              >
                                Edit
                              </ActionButton>

                              <ActionButton
                                icon={item.banned === true ? Power : Ban}
                                variant={
                                  item.banned === true ? "success" : "warning"
                                }
                                onClick={() => handleStatusChange(item)}
                                loading={actionLoading === `${item.id}-status`}
                                disabled={busy || Boolean(actionLoading)}
                              >
                                {item.banned === true ? "Activate" : "Deactivate"}
                              </ActionButton>

                              <ActionButton
                                icon={Archive}
                                variant="danger"
                                onClick={() => handleArchive(item)}
                                loading={actionLoading === `${item.id}-archive`}
                                disabled={busy || Boolean(actionLoading)}
                              >
                                Archive
                              </ActionButton>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {users.map((item) => {
                const protectedAccount = item.role === "superAdmin";
                const busy = actionLoading.startsWith(`${item.id}-`);

                return (
                  <div key={item.id} className="space-y-3 p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar name={item.name} />

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-800">
                          {item.name}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-slate-500">
                          {item.email}
                        </p>
                      </div>

                      <StatusBadge banned={item.banned} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <RoleBadge role={item.role} />

                      <span className="text-[10px] text-slate-400">
                        Joined {formatDate(item.createdAt)}
                      </span>
                    </div>

                    <p className="text-[10px] text-slate-500">
                      Email:{" "}
                      <span
                        className={
                          item.emailVerified
                            ? "font-semibold text-emerald-700"
                            : "font-semibold text-amber-700"
                        }
                      >
                        {item.emailVerified ? "Verified" : "Not verified"}
                      </span>
                    </p>

                    <div className="border-t border-slate-100 pt-3">
                      {protectedAccount ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-violet-700">
                          <ShieldCheck size={14} />
                          Protected Super Admin account
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <ActionButton
                            icon={Pencil}
                            onClick={() => openEditModal(item)}
                            disabled={busy || Boolean(actionLoading)}
                          >
                            Edit
                          </ActionButton>

                          <ActionButton
                            icon={item.banned === true ? Power : Ban}
                            variant={
                              item.banned === true ? "success" : "warning"
                            }
                            onClick={() => handleStatusChange(item)}
                            loading={actionLoading === `${item.id}-status`}
                            disabled={busy || Boolean(actionLoading)}
                          >
                            {item.banned === true ? "Activate" : "Deactivate"}
                          </ActionButton>

                          <ActionButton
                            icon={Archive}
                            variant="danger"
                            onClick={() => handleArchive(item)}
                            loading={actionLoading === `${item.id}-archive`}
                            disabled={busy || Boolean(actionLoading)}
                          >
                            Archive
                          </ActionButton>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination */}
        {!loading && !error && pagination.total > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-[11px] text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-700">
                {(pagination.page - 1) * pagination.limit + 1}
                {"–"}
                {Math.min(
                  pagination.page * pagination.limit,
                  pagination.total
                )}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-700">
                {pagination.total.toLocaleString("en-BD")}
              </span>{" "}
              accounts
            </p>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => changePage(pagination.page - 1)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft size={14} />
                Previous
              </button>

              <span className="min-w-16 text-center text-[11px] font-medium text-slate-500">
                {pagination.page} / {Math.max(pagination.totalPages, 1)}
              </span>

              <button
                type="button"
                disabled={
                  pagination.page >= pagination.totalPages
                }
                onClick={() => changePage(pagination.page + 1)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Access information */}
      <section className="flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm">
          <ShieldCheck size={18} />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-bold text-blue-900">
            Protected account management
          </p>
          <p className="mt-1 text-[11px] leading-5 text-blue-800/80">
            User account administration is restricted to Super Admin.
            Role permissions are checked by the server for every API request.
            Archiving preserves historical school records.
          </p>
        </div>
      </section>

      {/* Edit user modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeEditModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-user-title"
            className="my-auto w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Pencil size={18} />
                </div>

                <h3
                  id="edit-user-title"
                  className="text-base font-bold text-slate-900"
                >
                  Edit User Account
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Update the user's basic account information.
                </p>
              </div>

              <button
                type="button"
                onClick={closeEditModal}
                disabled={savingEdit}
                aria-label="Close edit dialog"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 p-5">
              <div>
                <label
                  htmlFor="edit-user-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Full Name
                </label>

                <input
                  id="edit-user-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={editForm.name}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-user-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Email Address
                </label>

                <input
                  id="edit-user-email"
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(event) =>
                    setEditForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
                  placeholder="Enter email address"
                />
              </div>

              <p className="rounded-xl bg-amber-50 p-3 text-[11px] leading-5 text-amber-800">
                Changing the email address may require the user to verify
                the new email address again.
              </p>

              {notice?.type === "error" && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
                >
                  {notice.message}
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={savingEdit}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingEdit ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <Save size={15} />
                  )}
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
