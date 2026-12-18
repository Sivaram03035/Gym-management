import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IndianRupee, ReceiptText, UserPlus } from "lucide-react";
import { api, ApiError, errorMessage, requestKey } from "@/lib/api";
import type { Invoice, Member } from "@/lib/types";
import { Button, Field, Input, Modal, Select, Switch, Textarea, useToast } from "@/components/ui";
import { money, todayIso } from "@/lib/utils";

export const GENDERS = ["Male", "Female", "Other"];
export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank Transfer", "Other"];

function fieldError(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.details && typeof error.details.field === "string") {
    return { [error.details.field]: error.message };
  }
  return {};
}

/* ------------------------------------------------------------------ Member */

export function MemberFormModal({
  open,
  onClose,
  member,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  member?: Member | null;
  onSaved?: (member: Member) => void;
}) {
  const toast = useToast();
  const editing = Boolean(member);
  const [form, setForm] = useState(() => blankMember(member));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(blankMember(member));
      setErrors({});
      setError("");
      setAllowDuplicate(false);
    }
  }, [open, member]);

  const set = (key: keyof ReturnType<typeof blankMember>, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setErrors({});
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      setErrors({ fullName: "Enter the member's full name." });
      return;
    }
    if (form.phone.replace(/\D/g, "").length < 10) {
      setErrors({ phone: "Enter a 10-digit phone number." });
      return;
    }
    setSaving(true);
    try {
      const base = {
        fullName: form.fullName.trim(),
        gender: form.gender,
        phone: form.phone.trim(),
        whatsappNumber: form.whatsappNumber.trim(),
        address: form.address.trim(),
        dateOfBirth: form.dateOfBirth,
        joiningDate: form.joiningDate,
        emergencyContact: form.emergencyContact.trim(),
        notes: form.notes.trim(),
        whatsappConsent: form.whatsappConsent,
      };
      if (editing && member) {
        const result = await api<{ member: Member }>("updateMember", {
          memberId: member.memberId,
          ...base,
          allowDuplicatePhone: allowDuplicate,
        });
        toast.success(`${result.member.fullName} was updated.`);
        onSaved?.(result.member);
      } else {
        const result = await api<{ member: Member }>(
          "createMember",
          { ...base, allowDuplicatePhone: allowDuplicate, requestKey: requestKey() },
          { timeoutMs: 90000 }
        );
        toast.success(`${result.member.fullName} (${result.member.memberId}) was added.`);
        onSaved?.(result.member);
      }
      onClose();
    } catch (err) {
      setErrors(fieldError(err));
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit member" : "Add member"}
      description={editing ? `Update ${member?.fullName}'s contact details.` : "Create the member record; a membership can be added next."}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button form="member-form" type="submit" loading={saving} icon={<UserPlus className="h-4 w-4" />}>
            {editing ? "Save changes" : "Add member"}
          </Button>
        </>
      }
    >
      <form id="member-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required error={errors.fullName} className="sm:col-span-2">
            <Input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="e.g. Karthik Raja" required />
          </Field>
          <Field label="Gender" error={errors.gender}>
            <Select value={form.gender} onChange={(e) => set("gender", e.target.value)}>
              <option value="">Not specified</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Phone" required error={errors.phone} hint="10-digit local number; country code added automatically.">
            <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} inputMode="tel" placeholder="9876543210" required />
          </Field>
          <Field label="WhatsApp number" error={errors.whatsappNumber} hint="Leave blank to use the phone number.">
            <Input value={form.whatsappNumber} onChange={(e) => set("whatsappNumber", e.target.value)} inputMode="tel" />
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
        </div>
        <div className="rounded-xl border border-line bg-ink-soft p-3.5">
          <Switch
            checked={form.whatsappConsent}
            onChange={(checked) => set("whatsappConsent", checked)}
            label="WhatsApp consent recorded"
            description="Required for automatic reminders. Manual reminders still show a consent warning."
          />
        </div>
        {allowDuplicate || (errors.phone && error.toLowerCase().includes("already")) ? (
          <label className="flex items-start gap-2 rounded-xl border border-warn/25 bg-warn/5 p-3 text-xs text-warn">
            <input
              type="checkbox"
              checked={allowDuplicate}
              onChange={(e) => setAllowDuplicate(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#c8f24e]"
            />
            Allow this phone number even though another member uses it (for example family members sharing a number).
          </label>
        ) : null}
        {error ? (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger">{error}</p>
        ) : null}
      </form>
    </Modal>
  );
}

function blankMember(member?: Member | null) {
  return {
    fullName: member?.fullName || "",
    gender: member?.gender || "",
    phone: member?.phone ? member.phone.replace(/^91(?=\d{10}$)/, "") : "",
    whatsappNumber: member?.whatsappNumber ? member.whatsappNumber.replace(/^91(?=\d{10}$)/, "") : "",
    address: member?.address || "",
    dateOfBirth: member?.dateOfBirth || "",
    joiningDate: member?.joiningDate || todayIso(),
    emergencyContact: member?.emergencyContact || "",
    notes: member?.notes || "",
    whatsappConsent: member?.whatsappConsent ?? false,
  };
}

/* ----------------------------------------------------------------- Payment */

export interface PaymentTarget {
  invoiceNumber: string;
  balance: number;
  total?: number;
  memberName?: string;
  memberId?: string;
}

export function RecordPaymentModal({
  open,
  onClose,
  target,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  target?: PaymentTarget | null;
  onSuccess?: (invoiceNumber: string) => void;
}) {
  const toast = useToast();
  const [invoiceNumber, setInvoiceNumber] = useState(target?.invoiceNumber || "");
  const [amount, setAmount] = useState(target ? String(target.balance) : "");
  const [paymentDate, setPaymentDate] = useState(todayIso());
  const [method, setMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const outstanding = useQuery({
    queryKey: ["invoices", "outstanding", "payment-picker"],
    queryFn: () =>
      api<{ items: Invoice[] }>("getInvoices", { outstandingOnly: true, pageSize: 200, page: 1 }),
    enabled: open && !target,
  });

  useEffect(() => {
    if (!open) return;
    setInvoiceNumber(target?.invoiceNumber || "");
    setAmount(target ? String(target.balance) : "");
    setPaymentDate(todayIso());
    setMethod("Cash");
    setReference("");
    setNotes("");
    setError("");
  }, [open, target]);

  const selected = useMemo(() => {
    if (target) return target;
    return (outstanding.data?.items || []).find((invoice) => invoice.invoiceNumber === invoiceNumber) || null;
  }, [target, outstanding.data, invoiceNumber]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!invoiceNumber) {
      setError("Select the invoice being paid.");
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a payment amount greater than zero.");
      return;
    }
    if (selected && !target && value > selected.balance + 0.004) {
      setError(`The outstanding balance is ${money(selected.balance)}. Reduce the amount or enable advance payments in Settings.`);
      return;
    }
    setSaving(true);
    try {
      await api(
        "createPayment",
        {
          invoiceNumber,
          amount: value,
          paymentDate,
          method,
          reference: reference.trim(),
          notes: notes.trim(),
          requestKey: requestKey(),
        },
        { timeoutMs: 90000 }
      );
      toast.success(`Payment of ${money(value)} recorded against ${invoiceNumber}.`);
      onSuccess?.(invoiceNumber);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record payment"
      description="Payments reduce the invoice balance immediately and are written to the Payments sheet."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button form="payment-form" type="submit" loading={saving} icon={<IndianRupee className="h-4 w-4" />}>
            Record payment
          </Button>
        </>
      }
    >
      <form id="payment-form" onSubmit={submit} className="space-y-4">
        {target ? (
          <div className="rounded-xl border border-line bg-ink-soft p-3.5">
            <p className="flex items-center gap-2 text-xs text-mist">
              <ReceiptText className="h-4 w-4 text-volt" /> Invoice {target.invoiceNumber}
            </p>
            <p className="mt-1 text-sm text-cream">
              {target.memberName ? `${target.memberName} · ` : ""}Outstanding <span className="font-semibold text-volt">{money(target.balance)}</span>
            </p>
          </div>
        ) : (
          <Field label="Invoice" required error={!outstanding.isLoading && !outstanding.data?.items.length ? "No invoices have an outstanding balance." : undefined}>
            <Select
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              disabled={outstanding.isLoading}
              required
            >
              <option value="">{outstanding.isLoading ? "Loading invoices…" : "Select an outstanding invoice"}</option>
              {(outstanding.data?.items || []).map((invoice) => (
                <option key={invoice.invoiceNumber} value={invoice.invoiceNumber}>
                  {invoice.invoiceNumber} · {invoice.memberName || invoice.memberId} · {money(invoice.balance)} due
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Amount"
            required
            hint={selected ? `Balance ${money(selected.balance)}` : undefined}
          >
            <Input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </Field>
          <Field label="Payment date" required>
            <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} max={todayIso()} required />
          </Field>
          <Field label="Method" required>
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Transaction reference">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UPI / card / bank reference" />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Optional note for the receipt" />
          </Field>
        </div>
        {error ? (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger">{error}</p>
        ) : null}
      </form>
    </Modal>
  );
}
