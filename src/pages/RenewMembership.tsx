import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, RefreshCw } from "lucide-react";
import { api, errorMessage, requestKey } from "@/lib/api";
import type { Invoice, Member, Membership, MemberProfile as MemberProfileData, Plan } from "@/lib/types";
import {
  Button,
  Card,
  CardHeader,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
  useToast,
} from "@/components/ui";
import { PAYMENT_METHODS } from "@/components/forms";
import { addDaysIso, formatDate, money, todayIso } from "@/lib/utils";

export default function RenewMembership() {
  const { memberId = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [completed, setCompleted] = useState<{ invoice: Invoice; membership: Membership } | null>(null);

  const profileQuery = useQuery({
    queryKey: ["member", memberId],
    queryFn: () => api<MemberProfileData>("getMemberById", { memberId }),
    enabled: Boolean(memberId),
  });
  const plansQuery = useQuery({
    queryKey: ["plans", "active"],
    queryFn: () => api<{ items: Plan[] }>("getPlans", { includeInactive: false }),
  });

  if (profileQuery.isLoading || plansQuery.isLoading) return <LoadingBlock label="Loading renewal details…" />;
  if (profileQuery.isError || !profileQuery.data) {
    return <ErrorBlock message={`Member ${memberId} could not be loaded.`} onRetry={() => void profileQuery.refetch()} />;
  }

  const profile = profileQuery.data;
  const plans = plansQuery.data?.items || [];
  const previous = pickPrevious(profile.memberships);

  if (!previous) {
    return (
      <div className="space-y-4">
        <PageHeader title="Renew membership" eyebrow={profile.member.memberId} description="This member has no previous membership to continue." />
        <Card className="p-8 text-center">
          <p className="text-sm text-mist">Create a first membership from the member profile instead.</p>
          <Link to={`/members/${encodeURIComponent(memberId)}`} className="mt-4 inline-block">
            <Button variant="outline">Open member profile</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow={profile.member.memberId}
        title={`Renew ${profile.member.fullName}`}
        description="The current period stays untouched. Renewal creates a new membership, a new invoice and an optional payment."
        actions={
          <Link to={`/members/${encodeURIComponent(memberId)}`}>
            <Button variant="outline" size="sm" icon={<ArrowLeft className="h-4 w-4" />}>Member profile</Button>
          </Link>
        }
      />

      {completed ? (
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 text-ok" />
            <div>
              <h2 className="font-display text-lg font-semibold text-cream">Renewal completed</h2>
              <p className="mt-1 text-sm text-mist">
                {completed.membership.membershipId} · {completed.membership.plan} · {formatDate(completed.membership.startDate)} to {formatDate(completed.membership.endDate)}
              </p>
              <p className="mt-1 text-sm text-mist">Invoice {completed.invoice.invoiceNumber} · {money(completed.invoice.total)} · balance {money(completed.invoice.balance)}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to={`/invoices/${encodeURIComponent(completed.invoice.invoiceNumber)}`}><Button size="sm">Open invoice</Button></Link>
                <Link to={`/members/${encodeURIComponent(memberId)}`}><Button size="sm" variant="outline">Back to member</Button></Link>
                <Button size="sm" variant="ghost" onClick={() => { setCompleted(null); void profileQuery.refetch(); }}>Renew again</Button>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <RenewalForm
          member={profile.member}
          previous={previous}
          plans={plans}
          onDone={async (result) => {
            setCompleted(result);
            toast.success(`Renewal ${result.membership.membershipId} completed.`);
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ["member", memberId] }),
              queryClient.invalidateQueries({ queryKey: ["members"] }),
              queryClient.invalidateQueries({ queryKey: ["memberships"] }),
              queryClient.invalidateQueries({ queryKey: ["invoices"] }),
              queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            ]);
          }}
          onCancel={() => navigate(`/members/${encodeURIComponent(memberId)}`)}
        />
      )}
    </div>
  );
}

function pickPrevious(memberships: Membership[]): Membership | null {
  const usable = memberships.filter((membership) => membership.status !== "Cancelled");
  if (!usable.length) return null;
  return usable.slice().sort((a, b) => (a.endDate < b.endDate ? 1 : -1))[0];
}

function RenewalForm({
  member,
  previous,
  plans,
  onDone,
  onCancel,
}: {
  member: Member;
  previous: Membership;
  plans: Plan[];
  onDone: (result: { invoice: Invoice; membership: Membership }) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const defaultStart = previous.endDate && previous.endDate >= todayIso() ? addDaysIso(previous.endDate, 1) : todayIso();
  const defaultPlan = useMemo(() => plans.find((plan) => plan.name === previous.plan) || plans[0] || null, [plans, previous.plan]);

  const [planId, setPlanId] = useState(defaultPlan?.id || "");
  const [startDate, setStartDate] = useState(defaultStart);
  const [durationDays, setDurationDays] = useState("");
  const [discount, setDiscount] = useState("");
  const [taxPercent, setTaxPercent] = useState("0");
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!planId && defaultPlan) setPlanId(defaultPlan.id);
  }, [defaultPlan, planId]);

  const plan = plans.find((item) => item.id === planId) || null;
  const custom = plan?.durationDays === 0;
  const days = plan ? (custom ? Number(durationDays) || 0 : plan.durationDays) : 0;
  const price = plan?.price ?? 0;
  const endDate = days > 0 ? addDaysIso(startDate, days - 1) : "";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!planId) {
      setError("Choose a plan for the renewal.");
      return;
    }
    if (custom && !Number(durationDays)) {
      setError("Enter the number of days for this custom renewal.");
      return;
    }
    if (startDate <= previous.endDate) {
      setError(`The renewal must start after the previous membership ends on ${formatDate(previous.endDate)}.`);
      return;
    }
    setSaving(true);
    try {
      const paid = Number(amountPaid) || 0;
      const result = await api<{ membership: Membership; invoice: Invoice }>(
        "renewMembership",
        {
          memberId: member.memberId,
          previousMembershipId: previous.membershipId,
          planId,
          startDate,
          durationDays: custom ? Number(durationDays) : undefined,
          discount: Number(discount) || 0,
          taxPercent: Number(taxPercent) || 0,
          notes: notes.trim(),
          payment: paid > 0 ? { amount: paid, method: paymentMethod, reference: reference.trim(), paymentDate: todayIso() } : undefined,
          requestKey: requestKey(),
        },
        { timeoutMs: 90_000 }
      );
      onDone(result);
    } catch (err) {
      setError(errorMessage(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
      <Card>
        <CardHeader title="Renewal details" description="Start date must be after the current period so periods never overlap." />
        <form id="renew-form" onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Plan" required className="sm:col-span-2">
            <Select value={planId} onChange={(e) => { setPlanId(e.target.value); setDurationDays(""); }} required>
              <option value="">Select a plan</option>
              {plans.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.durationDays === 0 ? "custom duration" : `${item.durationDays} days`} · {money(item.price)}</option>
              ))}
            </Select>
          </Field>
          <Field label="Start date" required hint={endDate ? `Ends ${formatDate(endDate)}` : undefined}>
            <Input type="date" value={startDate} min={addDaysIso(previous.endDate, 1)} onChange={(e) => setStartDate(e.target.value)} required />
          </Field>
          {custom ? (
            <Field label="Custom duration (days)" required>
              <Input type="number" min="1" max="3650" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} required />
            </Field>
          ) : (
            <Field label="Plan price">
              <Input value={money(price)} readOnly disabled />
            </Field>
          )}
          <Field label="Discount">
            <Input type="number" min="0" max={price} step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Tax percent">
            <Input type="number" min="0" max="100" step="0.01" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} />
          </Field>
          <Field label="Amount paid now" hint="Leave 0 to invoice the renewal and collect later.">
            <Input type="number" min="0" step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Payment method">
            <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              {PAYMENT_METHODS.map((method) => <option key={method} value={method}>{method}</option>)}
            </Select>
          </Field>
          <Field label="Transaction reference">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UPI / card / bank reference" />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Optional note for the renewal and invoice" />
          </Field>
          {error ? <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger sm:col-span-2">{error}</p> : null}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" loading={saving} icon={<RefreshCw className="h-4 w-4" />}>Renew membership</Button>
            <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
          </div>
        </form>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Current period" description="This row is preserved exactly as it is." />
          <dl className="divide-y divide-line-soft">
            <Row label="Membership" value={previous.membershipId} />
            <Row label="Plan" value={`${previous.plan} · ${previous.durationDays} days`} />
            <Row label="Type" value={<StatusBadge status={previous.type} />} />
            <Row label="Status" value={<StatusBadge status={previous.status} />} />
            <Row label="Start" value={formatDate(previous.startDate)} />
            <Row label="End" value={formatDate(previous.endDate)} />
            <Row label="Net amount" value={money(previous.netAmount)} />
            <Row label="Invoice" value={previous.invoiceNumber || "—"} />
          </dl>
        </Card>
        <Card>
          <CardHeader title="New period preview" />
          <dl className="divide-y divide-line-soft">
            <Row label="Member" value={`${member.fullName} (${member.memberId})`} />
            <Row label="Plan" value={plan ? plan.name : "—"} />
            <Row label="Duration" value={days ? `${days} days` : "—"} />
            <Row label="Start" value={formatDate(startDate)} />
            <Row label="End" value={endDate ? formatDate(endDate) : "—"} />
            <Row label="Price" value={money(price)} />
            <Row label="Discount" value={`− ${money(Number(discount) || 0)}`} />
            <Row label="Invoice total" value={money(Math.max(0, price - (Number(discount) || 0)))} />
            <Row label="Paid now" value={money(Number(amountPaid) || 0)} />
          </dl>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3">
      <dt className="text-xs text-mist-dim">{label}</dt>
      <dd className="text-right text-sm text-cream">{value}</dd>
    </div>
  );
}
