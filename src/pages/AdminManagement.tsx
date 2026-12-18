import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Pencil, ShieldCheck, UserPlus, Users } from "lucide-react";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { AdminRecord } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatCard,
  TableScroll,
  tdClass,
  thClass,
  tableClass,
  useToast,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/utils";

interface PermissionDef {
  key: string;
  label: string;
  description: string;
}

interface AdminsResponse {
  items: AdminRecord[];
  permissions: PermissionDef[];
}

const TEMP_PASSWORD = "Welcome#2026x";

export default function AdminManagement() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminRecord | null>(null);

  const query = useQuery({
    queryKey: ["admins"],
    queryFn: () => api<AdminsResponse>("getAdmins"),
  });

  const admins = query.data?.items || [];
  const permissionDefs = query.data?.permissions || [];
  const activeSuperAdmins = admins.filter((admin) => admin.role === "Super Admin" && admin.status === "Active").length;

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Security"
        title="Administrators"
        description="Super Admins manage staff access. Every new account must change its temporary password on first sign-in."
        actions={
          <Button size="sm" icon={<UserPlus className="h-4 w-4" />} onClick={() => setCreating(true)}>
            New admin
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Accounts" value={admins.length || "—"} icon={<Users className="h-5 w-5" />} tone="volt" />
        <StatCard label="Active" value={admins.filter((admin) => admin.status === "Active").length || "—"} tone="ok" />
        <StatCard label="Super Admins" value={activeSuperAdmins || "—"} hint="At least one must stay active" icon={<ShieldCheck className="h-5 w-5" />} tone="info" />
        <StatCard label="Locked / disabled" value={admins.filter((admin) => admin.status !== "Active" || Boolean(admin.lockedUntil)).length || "—"} tone="warn" />
      </div>

      <Card>
        <CardHeader title="Admin accounts" description="Permissions are checked by the backend on every action, not only in the interface." action={<Button variant="ghost" size="sm" onClick={() => void query.refetch()} loading={query.isFetching}>Refresh</Button>} />
        {query.isLoading ? (
          <LoadingBlock label="Loading administrators…" />
        ) : query.isError ? (
          <div className="p-4"><ErrorBlock message="Administrators could not be loaded." onRetry={() => void query.refetch()} /></div>
        ) : admins.length === 0 ? (
          <EmptyState title="No administrators" description="Create the first administrator account to get started." />
        ) : (
          <TableScroll>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Administrator</th>
                  <th className={thClass}>Role</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Permissions</th>
                  <th className={thClass}>Last login</th>
                  <th className={thClass}>Password</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((admin) => (
                  <tr key={admin.adminId} className="hover:bg-panel-3/40">
                    <td className={tdClass}>
                      <p className="font-medium text-cream">{admin.fullName}{admin.adminId === user?.adminId ? <span className="ml-2 text-[10px] uppercase tracking-wide text-volt">You</span> : null}</p>
                      <p className="text-[11px] text-mist-dim">{admin.email} · {admin.adminId}</p>
                    </td>
                    <td className={tdClass}><Badge tone={admin.role === "Super Admin" ? "volt" : "info"}>{admin.role}</Badge></td>
                    <td className={tdClass}>
                      <Badge tone={admin.status === "Active" ? "ok" : "danger"} dot>{admin.status}</Badge>
                      {admin.lockedUntil && new Date(admin.lockedUntil).getTime() > Date.now() ? <p className="mt-1 text-[11px] text-warn">Locked until {formatDateTime(admin.lockedUntil)}</p> : null}
                    </td>
                    <td className={tdClass}>
                      {admin.role === "Super Admin" ? <span className="text-[11px] text-volt">All permissions</span> : <span className="text-[11px]">{admin.permissions.length} granted</span>}
                    </td>
                    <td className={tdClass}>{admin.lastLoginAt ? formatDateTime(admin.lastLoginAt) : "Never"}</td>
                    <td className={tdClass}>{admin.mustChangePassword ? <Badge tone="warn">Change required</Badge> : <span className="text-[11px] text-mist-dim">Set</span>}</td>
                    <td className={`${tdClass} text-right`}>
                      <Button variant="ghost" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(admin)}>Edit</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Card>

      <p className="rounded-xl border border-line bg-ink-soft px-4 py-3 text-[11px] leading-relaxed text-mist">
        <KeyRound className="mr-1.5 inline h-3.5 w-3.5 text-volt" />
        Passwords are salted and hashed with PBKDF2. Nobody — including a Super Admin — can read an existing password. Disabling and demoting the last active Super Admin is blocked by the backend.
      </p>

      <AdminModal
        open={creating || Boolean(editing)}
        admin={editing}
        permissionDefs={permissionDefs}
        currentAdminId={user?.adminId}
        activeSuperAdmins={activeSuperAdmins}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSaved={() => {
          setCreating(false);
          setEditing(null);
          void queryClient.invalidateQueries({ queryKey: ["admins"] });
          toast.success("Administrator record saved. Existing sessions are re-checked on every request.");
        }}
      />
    </div>
  );
}

function AdminModal({
  open,
  admin,
  permissionDefs,
  currentAdminId,
  activeSuperAdmins,
  onClose,
  onSaved,
}: {
  open: boolean;
  admin: AdminRecord | null;
  permissionDefs: PermissionDef[];
  currentAdminId?: string;
  activeSuperAdmins: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const editing = Boolean(admin);
  const isSelf = Boolean(admin && admin.adminId === currentAdminId);
  const lastSuper = Boolean(admin && admin.role === "Super Admin" && admin.status === "Active" && activeSuperAdmins <= 1);
  const [form, setForm] = useState(() => adminForm(admin));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(adminForm(admin));
      setError("");
    }
  }, [open, admin]);

  const set = (key: keyof ReturnType<typeof adminForm>, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const togglePermission = (key: string) => {
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(key)
        ? current.permissions.filter((item) => item !== key)
        : [...current.permissions, key],
    }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (form.fullName.trim().length < 2) {
      setError("Enter the administrator's full name.");
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      setError("Enter a valid email address — it is used to sign in.");
      return;
    }
    if (!editing && form.password.length < 8) {
      setError("Set a temporary password of at least 8 characters. The admin must change it on first sign-in.");
      return;
    }
    setSaving(true);
    try {
      if (editing && admin) {
        await api("updateAdmin", {
          adminId: admin.adminId,
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          role: form.role,
          status: form.status,
          permissions: form.permissions,
          password: form.password ? form.password : undefined,
        });
      } else {
        const result = await api<{ temporaryPassword: string }>("createAdmin", {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          role: form.role,
          permissions: form.permissions,
          password: form.password,
        });
        toast.success(`Account created. Temporary password: ${result.temporaryPassword}`);
      }
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.details && typeof err.details.field === "string") {
        setError(err.message);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${admin?.fullName}` : "New administrator"}
      description={editing ? "Changes apply immediately. Revoked permissions are enforced by the backend on the next request." : "Create a staff account with the minimum permissions needed."}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button form="admin-form" type="submit" loading={saving}>{editing ? "Save changes" : "Create account"}</Button>
        </>
      }
    >
      <form id="admin-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required>
            <Input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} required />
          </Field>
          <Field label="Email" required hint="Used as the sign-in ID.">
            <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} required autoComplete="off" />
          </Field>
          <Field label="Role" required>
            <Select value={form.role} onChange={(e) => set("role", e.target.value)} disabled={isSelf && form.role === "Super Admin"}>
              <option value="Admin">Admin</option>
              <option value="Super Admin">Super Admin</option>
            </Select>
          </Field>
          <Field label="Status" required hint={isSelf ? "You cannot disable your own account." : lastSuper ? "This is the last active Super Admin and cannot be disabled." : undefined}>
            <Select value={form.status} onChange={(e) => set("status", e.target.value)} disabled={isSelf || lastSuper}>
              <option value="Active">Active</option>
              <option value="Disabled">Disabled</option>
            </Select>
          </Field>
          <Field label={editing ? "Reset password" : "Temporary password"} required={!editing} hint={editing ? "Leave blank to keep the current password. Setting one forces a change on next sign-in." : `Defaults to ${TEMP_PASSWORD}; the admin must change it after signing in.`} className="sm:col-span-2">
            <Input
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              type="password"
              autoComplete="new-password"
              placeholder={editing ? "Leave blank to keep current" : TEMP_PASSWORD}
              required={!editing}
            />
          </Field>
        </div>

        <div className="space-y-2 rounded-xl border border-line p-4">
          <p className="text-xs font-medium text-cream">Permissions</p>
          {form.role === "Super Admin" ? (
            <p className="text-[11px] text-mist">Super Admins automatically receive every permission, including plans, settings, backups, administrators and audit logs.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {permissionDefs.map((def) => (
                <label key={def.key} className="flex cursor-pointer items-start gap-2 rounded-lg border border-line-soft bg-ink-soft px-3 py-2">
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(def.key)}
                    onChange={() => togglePermission(def.key)}
                    className="mt-0.5 h-4 w-4 accent-[#c8f24e]"
                  />
                  <span>
                    <span className="block text-xs text-cream">{def.label}</span>
                    <span className="block text-[11px] text-mist-dim">{def.description}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {error ? <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">{error}</p> : null}
      </form>
    </Modal>
  );
}

function adminForm(admin: AdminRecord | null) {
  return {
    fullName: admin?.fullName || "",
    email: admin?.email || "",
    role: admin?.role || "Admin",
    status: admin?.status || "Active",
    permissions: admin?.permissions || ["members", "memberships", "invoices", "payments", "expenses", "reminders"],
    password: "",
  };
}
