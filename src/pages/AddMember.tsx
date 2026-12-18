import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarPlus, Info, UserPlus } from "lucide-react";
import { api, ApiError, errorMessage, requestKey } from "@/lib/api";
import type { Member, Plan } from "@/lib/types";
import {
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  Switch,
  Textarea,
  useToast,
} from "@/components/ui";
import { PAYMENT_METHODS } from "@/components/forms";
import { addDaysIso, formatDate, money, todayIso } from "@/lib/utils";

const GENDERS = ["Male", "Female", "Other"];

export default function AddMember() {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(() => blankForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [addMembership, setAddMembership] = useState(true);

  const plansQuery = useQuery({
    queryKey: ["plans", "active"],
    queryFn: () => api<{ items: Plan[] }>("getPlans", { includeInactive: false }),
  });
  const plans = plansQuery.data?.items || [];
  const selectedPlan = useMemo(() => plans.find((plan) => plan.id === form.planId), [plans, form.planId]);
  const isCustom = selectedPlan ? selectedPlan.durationDays === 0 : false;
  const durationDays = selectedPlan ? (isCustom ? Number(form.durationDays) || 0 : selectedPlan.durationDays) : 0;
  const startDate = form.startDate || todayIso();
  const endDate = durationDays > 0 ? addDaysIso(startDate, durationDays - 1) : "";
  const price = Number(form.planPrice !== "" ? form.planPrice : selectedPlan?.price ?? 0) || 0;
  const discount = Number(form.discount) || 0;
  const taxPercent = Number(form.taxPercent) || 0;
  const tax = Math.round((price - discount) * (taxPercent / 100) * 100) / 100;
  const total = Math.round((price - discount + tax) * 100) / 100;

  useEffect(() => {
    if (plans.length && !form.planId) {
      setForm((current) => ({ ...current, planId: plans[0].id, planPrice: String(plans[0].price) }));
    }
  }, [plans, form.planId]);

  const set = (key: keyof ReturnType<typeof blankForm>, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setErrors({});
    if (form.fullName.trim().length < 2) {
      setErrors({ fullName: "Enter the member's full name." });
      return;
    }
    if (form.phone.replace(/\D/g, "").length < 10) {
      setErrors({ phone: "Enter a 10-digit phone number." });
      return;
    }
    if (addMembership && !form.planId) {
      setErrors({ planId: "Choose a membership plan." });
      return;
    }
    if (addMembership && isCustom && (!Number(form.durationDays) || Number(form.durationDays) < 1)) {
      setErrors({ durationDays: "Enter the number of days for the custom membership." });
      return;
    }
    if (addMembership && discount > price) {
      setErrors({ discount: "Discount cannot be more than the membership price." });
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: form.fullName.trim(),
        gender: form.gender,
        phone: form.phone.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        address: form.address.trim(),
        dateOfBirth: form.dateOfBirth,
        joiningDate: form.joiningDate || todayIso(),
        emergencyContact: form.emergencyContact.trim(),
        notes: form.notes.trim(),
        whatsappConsent: form.whatsappConsent,
        allowDuplicatePhone: allowDuplicate,
        requestKey: requestKey(),
      };
      if (addMembership) {
        const paymentAmount = Number(form.amountPaid) || 0;
        payload.initialMembership = {
          planId: form.planId,
          startDate,
          durationDays: isCustom ? Number(form.durationDays) : undefined,
          planPrice: price,
          discount: discount || undefined,
          taxPercent,
          payment:
            paymentAmount > 0
              ? {
                  amount: paymentAmount,
                  method: form.paymentMethod,
                  reference: form.reference.trim(),
                  paymentDate: form.paymentDate || todayIso(),
                }
              : undefined,
        };
      }
      const result = await api<{ member: Member }>("createMember", payload, { timeoutMs: 90_000 });
      toast.success(
        addMembership
          ? `${result.member.fullName} was added with a ${selectedPlan?.name} membership.`
          : `${result.member.fullName} was added. Add a membership when they are ready.`
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["members"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
        queryClient.invalidateQueries({ queryKey: ["memberships"] }),
      ]);
      navigate(`/members/${encodeURIComponent(result.member.memberId)}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.details && typeof err.details.field === "string") {
        setErrors({ [err.details.field]: err.message });
      }
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Front desk"
        title="Add member"
        description="Create the member record and, optionally, their first membership with an invoice and payment in one step."
        actions={
          <Link to="/members">
            <Button variant="outline" size="sm" icon={<ArrowLeft className="h-4 w-4" />}>
              Back to members
            </Button>
          </Link>
        }
      />

      <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Member details" description="Name and phone are required. Everything else can be added later." />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Full name" required error={errors.fullName} className="sm:col-span-2">
                <Input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="e.g. Karthik Raja" autoFocus required />
              </Field>
              <Field label="Phone" required error={errors.phone} hint="10-digit local number; +91 is added automatically.">
                <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" placeholder="9876543210" required />
              </Field>
              <Field label="WhatsApp number" error={errors.whatsappNumber} hint="Leave blank to use the phone number.">
                <Input value={form.whatsappNumber} onChange={(e) => set("whatsappNumber", e.target.value)} inputMode="tel" placeholder="Optional" />
              </Field>
              <Field label="Gender" error={errors.gender}>
                <Select value={form.gender} onChange={(e) => set("gender", e.target.value)}>
                  <option value="">Not specified</option>
                  {GENDERS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Date of birth" error={errors.dateOfBirth}>
                <Input type="date" value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} max={todayIso()} />
              </Field>
              <Field label="Joining date" error={errors.joiningDate}>
                <Input type="date" value={form.joiningDate} onChange={(e) => set("joiningDate", e.target.value)} />
              </Field>
              <Field label="Emergency contact" error={errors.emergencyContact}>
                <Input value={form.emergencyContact} onChange={(e) => set("emergencyContact", e.target.value)} placeholder="Name and phone" />
              </Field>
              <Field label="Address" error={errors.address} className="sm:col-span-2">
                <Textarea value={form.address} onChange={(e) => set("address", e.target.value)} rows={2} placeholder="Area, town" />
              </Field>
              <Field label="Notes" error={errors.notes} className="sm:col-span-2">
                <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} placeholder="Medical notes, preferences…" />
              </Field>
              <div className="rounded-xl border border-line bg-ink-soft p-3.5 sm:col-span-2">
                <Switch
                  checked={form.whatsappConsent}
                  onChange={(checked) => set("whatsappConsent", checked)}
                  label="WhatsApp consent recorded"
                  description="The member agreed to receive gym reminders on WhatsApp. Automatic reminders require this."
                />
              </div>
              {allowDuplicate || (errors.phone && error.toLowerCase().includes("already")) ? (
                <label className="flex items-start gap-2 rounded-xl border border-warn/25 bg-warn/5 p-3 text-xs text-warn sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#c8f24e]"
                  />
                  Allow this phone number even though another member uses it (for example family members sharing a number).
                </label>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="First membership"
              description="Creates the membership row, an invoice and an optional payment. Nothing is overwritten."
              action={
                <Switch checked={addMembership} onChange={setAddMembership} label="Include membership" />
              }
            />
            {addMembership ? (
              <div className="grid gap-4 p-5 sm:grid-cols-2">
                <Field label="Plan" required error={errors.planId} className="sm:col-span-2">
                  <Select value={form.planId} onChange={(e) => {
                    const plan = plans.find((item) => item.id === e.target.value);
                    setForm((current) => ({ ...current, planId: e.target.value, planPrice: plan ? String(plan.price) : current.planPrice, durationDays: plan && plan.durationDays === 0 ? current.durationDays : "" }));
                  }} required>
                    <option value="">{plansQuery.isLoading ? "Loading plans…" : "Select a plan"}</option>
                    {plans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} · {plan.durationDays === 0 ? "custom duration" : `${plan.durationDays} days`} · {money(plan.price)}
                      </option>
                    ))}
                  </Select>
                </Field>
                {isCustom ? (
                  <Field label="Custom duration (days)" required error={errors.durationDays}>
                    <Input type="number" min="1" max="3650" value={form.durationDays} onChange={(e) => set("durationDays", e.target.value)} required />
                  </Field>
                ) : null}
                <Field label="Membership start" required error={errors.startDate} hint={endDate ? `Ends ${formatDate(endDate)}` : undefined}>
                  <Input type="date" value={startDate} onChange={(e) => set("startDate", e.target.value)} required />
                </Field>
                <Field label="Membership price" required error={errors.planPrice} hint="Defaults to the plan price. Override only for a one-off adjustment.">
                  <Input type="number" min="0" step="0.01" value={form.planPrice} onChange={(e) => set("planPrice", e.target.value)} required />
                </Field>
                <Field label="Discount" error={errors.discount}>
                  <Input type="number" min="0" step="0.01" value={form.discount} onChange={(e) => set("discount", e.target.value)} placeholder="0" />
                </Field>
                <Field label="Tax percent" error={errors.taxPercent} hint="Uses the default from Settings when left as configured.">
                  <Input type="number" min="0" max="100" step="0.01" value={form.taxPercent} onChange={(e) => set("taxPercent", e.target.value)} />
                </Field>
                <Field label="Amount paid now" error={errors.amountPaid} hint="Leave 0 to keep the invoice unpaid.">
                  <Input type="number" min="0" step="0.01" value={form.amountPaid} onChange={(e) => set("amountPaid", e.target.value)} placeholder="0" />
                </Field>
                <Field label="Payment method" error={errors.paymentMethod}>
                  <Select value={form.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)}>
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Payment date" error={errors.paymentDate}>
                  <Input type="date" value={form.paymentDate} onChange={(e) => set("paymentDate", e.target.value)} max={todayIso()} />
                </Field>
                <Field label="Transaction reference" error={errors.reference} className="sm:col-span-2">
                  <Input value={form.reference} onChange={(e) => set("reference", e.target.value)} placeholder="UPI / card / bank reference (optional)" />
                </Field>
              </div>
            ) : (
              <div className="flex items-start gap-2 p-5 text-xs text-mist">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
                The member is created without a membership. Add one from their profile when they are ready to start.
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="xl:sticky xl:top-24">
            <CardHeader title="Summary" description="Final amounts are calculated again by the backend." />
            <div className="space-y-2.5 p-5 text-sm">
              <Row label="Plan" value={selectedPlan?.name || "—"} />
              <Row label="Duration" value={durationDays ? `${durationDays} days` : "—"} />
              <Row label="Start" value={formatDate(startDate)} />
              <Row label="End" value={endDate ? formatDate(endDate) : "—"} />
              <div className="my-2 border-t border-line-soft" />
              <Row label="Price" value={money(price)} />
              <Row label="Discount" value={`− ${money(discount)}`} />
              <Row label={`Tax (${taxPercent}%)`} value={money(tax)} />
              <div className="flex items-center justify-between border-t border-line-soft pt-2.5">
                <span className="font-medium text-cream">Invoice total</span>
                <span className="font-display text-lg font-semibold text-volt">{money(total)}</span>
              </div>
              <Row label="Paid now" value={money(Number(form.amountPaid) || 0)} />
              <Row label="Balance" value={money(Math.max(0, total - (Number(form.amountPaid) || 0)))} />
            </div>
            <div className="border-t border-line-soft p-5">
              {error ? (
                <p className="mb-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger">{error}</p>
              ) : null}
              <Button type="submit" loading={saving} icon={<UserPlus className="h-4 w-4" />} className="w-full">
                Add member
              </Button>
              <p className="mt-2 text-center text-[11px] text-mist-dim">
                <CalendarPlus className="mr-1 inline h-3 w-3" />
                Membership and invoice are created together.
              </p>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-mist">{label}</span>
      <span className="text-right text-cream">{value}</span>
    </div>
  );
}

function blankForm() {
  return {
    fullName: "",
    gender: "",
    phone: "",
    whatsappNumber: "",
    address: "",
    dateOfBirth: "",
    joiningDate: todayIso(),
    emergencyContact: "",
    notes: "",
    whatsappConsent: false,
    planId: "",
    planPrice: "",
    durationDays: "",
    startDate: todayIso(),
    discount: "",
    taxPercent: "0",
    amountPaid: "",
    paymentMethod: "Cash",
    paymentDate: todayIso(),
    reference: "",
  };
}
