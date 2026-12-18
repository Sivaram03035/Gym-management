import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dumbbell, Pencil, Plus } from "lucide-react";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { Plan } from "@/lib/types";
import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  TableScroll,
  Textarea,
  tdClass,
  thClass,
  tableClass,
  useToast,
} from "@/components/ui";
import { formatDate, money } from "@/lib/utils";

interface PlansResponse {
  items: Plan[];
  summary: { total: number; active: number; needsPricing: number };
}

export default function Plans() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Plan | null>(null);
  const [creating, setCreating] = useState(false);

  const query = useQuery({
    queryKey: ["plans"],
    queryFn: () => api<PlansResponse>("getPlans", { includeInactive: true }),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["plans"] });

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Membership plans"
        description="Set the price and duration for each plan. Plans are shared by new memberships and renewals; history keeps the plan name it was sold under."
        actions={
          <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
            New plan
          </Button>
        }
      />

      {query.data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Plans" value={query.data.summary.total} icon={<Dumbbell className="h-5 w-5" />} tone="volt" />
          <StatCard label="Active" value={query.data.summary.active} tone="ok" />
          <StatCard label="Need pricing" value={query.data.summary.needsPricing} hint="Active plans still at ₹0" tone={query.data.summary.needsPricing ? "warn" : "ok"} />
        </div>
      ) : null}

      <Card>
        <CardHeader title="Plan catalogue" description="A fixed plan's duration cannot be changed after creation. Create a new plan instead." action={<Button variant="ghost" size="sm" onClick={() => void query.refetch()} loading={query.isFetching}>Refresh</Button>} />
        {query.isLoading ? (
          <LoadingBlock label="Loading plans…" />
        ) : query.isError ? (
          <p className="px-5 py-10 text-center text-sm text-danger">{errorMessage(query.error)}</p>
        ) : (
          <TableScroll>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Plan</th>
                  <th className={thClass}>Duration</th>
                  <th className={thClass}>Price</th>
                  <th className={thClass}>Used</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Updated</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(query.data?.items || []).map((plan) => (
                  <tr key={plan.id} className="hover:bg-panel-3/40">
                    <td className={tdClass}>
                      <p className="font-medium text-cream">{plan.name}</p>
                      {plan.description ? <p className="text-[11px] text-mist-dim">{plan.description}</p> : null}
                    </td>
                    <td className={tdClass}>{plan.durationDays === 0 ? "Custom duration" : `${plan.durationDays} days`}</td>
                    <td className={`${tdClass} ${plan.price <= 0 && plan.durationDays !== 0 ? "text-warn" : "text-cream"}`}>
                      {money(plan.price)}
                      {plan.price <= 0 && plan.active && plan.durationDays !== 0 ? <p className="text-[11px] text-warn">Set a price before selling this plan.</p> : null}
                    </td>
                    <td className={tdClass}>{plan.usageCount ?? 0}</td>
                    <td className={tdClass}><StatusBadge status={plan.active ? "Active" : "Inactive"} /></td>
                    <td className={tdClass}>{formatDate(plan.updatedAt || plan.createdAt)}</td>
                    <td className={`${tdClass} text-right`}>
                      <Button variant="ghost" size="icon" title="Edit plan" onClick={() => setEditing(plan)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        )}
      </Card>

      <PlanModal
        open={creating || Boolean(editing)}
        plan={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        onSaved={() => {
          setCreating(false);
          setEditing(null);
          void refresh();
        }}
      />
    </div>
  );
}

function PlanModal({ open, plan, onClose, onSaved }: { open: boolean; plan: Plan | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const editing = Boolean(plan);
  const fixedDuration = Boolean(plan && plan.durationDays > 0);
  const [form, setForm] = useState(() => planForm(plan));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(planForm(plan));
      setError("");
    }
  }, [open, plan]);

  const set = (key: keyof ReturnType<typeof planForm>, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (form.name.trim().length < 2) {
      setError("Enter a plan name.");
      return;
    }
    if (form.durationDays === "" || (!editing && Number(form.durationDays) < 1 && form.name.trim().toLowerCase() !== "custom")) {
      setError("Enter the duration in days, or name the plan Custom to choose the duration per membership.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        durationDays: Number(form.durationDays),
        price: Number(form.price) || 0,
        active: form.active,
        description: form.description.trim(),
      };
      if (editing && plan) {
        await api("updatePlan", { planId: plan.id, ...payload });
        toast.success(`${payload.name} was updated.`);
      } else {
        await api("createPlan", payload);
        toast.success(`${payload.name} was created.`);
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
      title={editing ? `Edit ${plan?.name}` : "New plan"}
      description="Prices are configured here; the app never assumes a gym's pricing."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button form="plan-form" type="submit" loading={saving}>{editing ? "Save plan" : "Create plan"}</Button>
        </>
      }
    >
      <form id="plan-form" onSubmit={submit} className="space-y-4">
        <Field label="Plan name" required>
          <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Monthly" required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Duration (days)"
            required
            hint={fixedDuration ? "Fixed duration plans cannot be changed. Create a new plan instead." : "Use 0 only for a Custom plan."}
          >
            <Input
              type="number"
              min="0"
              max="3650"
              value={form.durationDays}
              onChange={(e) => set("durationDays", e.target.value)}
              disabled={fixedDuration}
              required
            />
          </Field>
          <Field label="Price" required hint="Set 0 until you are ready; plans need a real price before sale.">
            <Input type="number" min="0" step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} required />
          </Field>
        </div>
        <Field label="Description">
          <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} placeholder="Shown in plan pickers" />
        </Field>
        <label className="flex items-center gap-2 text-sm text-mist">
          <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} className="h-4 w-4 accent-[#c8f24e]" />
          Active — available for new memberships and renewals
        </label>
        {error ? <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">{error}</p> : null}
      </form>
    </Modal>
  );
}

function planForm(plan: Plan | null) {
  return {
    name: plan?.name || "",
    durationDays: plan ? String(plan.durationDays) : "",
    price: plan ? String(plan.price) : "",
    active: plan ? plan.active : true,
    description: plan?.description || "",
  };
}
