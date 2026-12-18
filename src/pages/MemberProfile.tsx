import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarPlus,
  IndianRupee,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserRound,
} from "lucide-react";
import { api, errorMessage, requestKey } from "@/lib/api";
import type { Member, MemberProfile as MemberProfileData, Plan } from "@/lib/types";
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  Tabs,
  TableScroll,
  tdClass,
  thClass,
  tableClass,
  useToast,
} from "@/components/ui";
import { MemberFormModal, PAYMENT_METHODS } from "@/components/forms";
import { addDaysIso, formatDate, formatDateTime, money, todayIso } from "@/lib/utils";

type Tab = "overview" | "memberships" | "invoices" | "payments" | "reminders";

export default function MemberProfile() {
  const { memberId = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("overview");
  const [editing, setEditing] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [addingMembership, setAddingMembership] = useState(false);

  const query = useQuery({
    queryKey: ["member", memberId],
    queryFn: () => api<MemberProfileData>("getMemberById", { memberId }),
    enabled: Boolean(memberId),
  });

  // Hooks must run before any early return (loading/error), otherwise navigating
  // from "loading" to "loaded" changes the hook count and crashes the page.
  const activeMembership = useMemo(
    () => query.data?.memberships.find((item) => item.status === "Active") ?? query.data?.memberships[0] ?? null,
    [query.data]
  );

  if (query.isLoading) return <LoadingBlock label="Loading member record…" />;
  if (query.isError || !query.data) {
    return (
      <div className="space-y-4">
        <ErrorBlock message={`Member ${memberId} could not be loaded. It may have been archived or the ID is wrong.`} onRetry={() => void query.refetch()} />
        <div className="text-center">
          <Link to="/members" className="text-sm text-volt hover:underline">
            Back to members
          </Link>
        </div>
      </div>
    );
  }

  const data = query.data;
  const member = data.member;

  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["member", memberId] }),
      queryClient.invalidateQueries({ queryKey: ["members"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      queryClient.invalidateQueries({ queryKey: ["memberships"] }),
      queryClient.invalidateQueries({ queryKey: ["payments"] }),
    ]);
  };

  const archive = async () => {
    setBusy(true);
    try {
      await api("deleteMember", { memberId: member.memberId });
      toast.success(`${member.fullName} was archived. History is preserved.`);
      setArchiving(false);
      await refreshAll();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    setBusy(true);
    try {
      await api("restoreMember", { memberId: member.memberId });
      toast.success(`${member.fullName} was restored.`);
      await refreshAll();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow={member.memberId}
        title={member.fullName}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {member.phone}</span>
            {member.address ? <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {member.address}</span> : null}
            <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5" /> Joined {formatDate(member.joiningDate)}</span>
          </span>
        }
        actions={
          <>
            <Link to="/members">
              <Button variant="ghost" size="sm" icon={<ArrowLeft className="h-4 w-4" />}>
                Members
              </Button>
            </Link>
            <Button variant="outline" size="sm" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            {activeMembership ? (
              <Button size="sm" icon={<RefreshCw className="h-4 w-4" />} onClick={() => navigate(`/memberships/renew/${encodeURIComponent(member.memberId)}`)}>
                Renew
              </Button>
            ) : (
              <Button size="sm" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setAddingMembership(true)} disabled={Boolean(member.deletedAt)}>
                Add membership
              </Button>
            )}
            {member.deletedAt ? (
              <Button variant="secondary" size="sm" icon={<RotateCcw className="h-4 w-4" />} onClick={() => void restore()} loading={busy}>
                Restore
              </Button>
            ) : (
              <Button variant="danger" size="sm" icon={<Trash2 className="h-4 w-4" />} onClick={() => setArchiving(true)}>
                Archive
              </Button>
            )}
          </>
        }
      />

      {member.deletedAt ? (
        <div className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-xs text-danger">
          This member is archived. Their records still exist; restore the member to renew or edit.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Status" value={<StatusBadge status={member.status} />} hint={member.currentPlan ? `${member.currentPlan} plan` : "No plan"} tone="volt" />
        <StatCard label="Expiry" value={member.expiryDate ? formatDate(member.expiryDate) : "—"} hint={member.expiryDate ? `${member.daysToExpiry ?? 0} days from today` : "No membership"} tone={(member.daysToExpiry ?? 0) <= 5 ? "warn" : "ok"} />
        <StatCard label="Billed" value={money(data.totals.billed)} hint={`${data.invoices.length} invoice(s)`} icon={<IndianRupee className="h-5 w-5" />} tone="info" />
        <StatCard label="Outstanding" value={money(data.totals.outstanding)} hint={`${money(data.totals.paid)} paid`} tone={data.totals.outstanding > 0 ? "warn" : "ok"} />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "memberships", label: "Memberships", count: data.memberships.length },
          { value: "invoices", label: "Invoices", count: data.invoices.length },
          { value: "payments", label: "Payments", count: data.payments.length },
          { value: "reminders", label: "Reminders", count: data.reminders.length },
        ]}
      />

      {tab === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Contact & profile" />
            <dl className="divide-y divide-line-soft">
              <InfoRow label="Member ID" value={member.memberId} />
              <InfoRow label="Phone" value={member.phone} />
              <InfoRow label="WhatsApp" value={member.whatsappNumber || "—"} />
              <InfoRow label="Gender" value={member.gender || "—"} />
              <InfoRow label="Date of birth" value={formatDate(member.dateOfBirth)} />
              <InfoRow label="Emergency contact" value={member.emergencyContact || "—"} />
              <InfoRow label="Address" value={member.address || "—"} />
              <InfoRow label="WhatsApp consent" value={member.whatsappConsent ? `Yes${member.consentDate ? ` · ${formatDate(member.consentDate)}` : ""}` : "No"} />
              <InfoRow label="Notes" value={member.notes || "—"} />
            </dl>
          </Card>
          <Card>
            <CardHeader title="Current membership" description="The most recent membership period for this member." action={activeMembership ? <Link to={`/memberships`} className="text-xs text-volt hover:underline">All memberships</Link> : null} />
            {activeMembership ? (
              <dl className="divide-y divide-line-soft">
                <InfoRow label="Membership" value={activeMembership.membershipId} />
                <InfoRow label="Plan" value={`${activeMembership.plan} · ${activeMembership.durationDays} days`} />
                <InfoRow label="Type" value={activeMembership.type} />
                <InfoRow label="Period" value={`${formatDate(activeMembership.startDate)} → ${formatDate(activeMembership.endDate)}`} />
                <InfoRow label="Status" value={<StatusBadge status={activeMembership.status} />} />
                <InfoRow label="Net amount" value={money(activeMembership.netAmount)} />
                <InfoRow label="Invoice" value={activeMembership.invoiceNumber ? <Link className="text-volt hover:underline" to={`/invoices/${encodeURIComponent(activeMembership.invoiceNumber)}`}>{activeMembership.invoiceNumber}</Link> : "—"} />
              </dl>
            ) : (
              <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
                <p className="text-sm text-mist">This member has no membership yet.</p>
                <Button size="sm" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setAddingMembership(true)} disabled={Boolean(member.deletedAt)}>
                  Add membership
                </Button>
              </div>
            )}
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Recent activity" description="Latest invoices and payments on this account." />
            {data.invoices.length || data.payments.length ? (
              <TableScroll>
                <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>Date</th>
                      <th className={thClass}>Type</th>
                      <th className={thClass}>Reference</th>
                      <th className={thClass}>Amount</th>
                      <th className={thClass}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...data.invoices.map((invoice) => ({
                      key: `i-${invoice.invoiceNumber}`,
                      date: invoice.invoiceDate,
                      type: "Invoice",
                      ref: invoice.invoiceNumber,
                      href: `/invoices/${encodeURIComponent(invoice.invoiceNumber)}`,
                      amount: invoice.total,
                      status: invoice.paymentStatus,
                    })),
                    ...data.payments.map((payment) => ({
                      key: `p-${payment.paymentId}`,
                      date: payment.paymentDate,
                      type: `Payment · ${payment.method}`,
                      ref: payment.invoiceNumber,
                      href: `/invoices/${encodeURIComponent(payment.invoiceNumber)}`,
                      amount: payment.amount,
                      status: "Paid",
                    }))].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8).map((row) => (
                      <tr key={row.key}>
                        <td className={tdClass}>{formatDate(row.date)}</td>
                        <td className={tdClass}>{row.type}</td>
                        <td className={tdClass}><Link to={row.href} className="text-volt hover:underline">{row.ref}</Link></td>
                        <td className={`${tdClass} text-cream`}>{money(row.amount)}</td>
                        <td className={tdClass}><StatusBadge status={row.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            ) : (
              <EmptyState title="No billing activity yet" description="Invoices and payments will appear here once a membership is added." />
            )}
          </Card>
        </div>
      ) : null}

      {tab === "memberships" ? (
        <Card>
          <CardHeader title="Membership history" description="Every period is a separate row. Renewals and extensions link to the one before." />
          {data.memberships.length ? (
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Membership</th>
                    <th className={thClass}>Plan</th>
                    <th className={thClass}>Type</th>
                    <th className={thClass}>Period</th>
                    <th className={thClass}>Net</th>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.memberships.map((membership) => (
                    <tr key={membership.membershipId}>
                      <td className={tdClass}>
                        <p className="text-cream">{membership.membershipId}</p>
                        {membership.previousMembershipId ? <p className="text-[11px] text-mist-dim">after {membership.previousMembershipId}</p> : null}
                      </td>
                      <td className={tdClass}>{membership.plan}<p className="text-[11px] text-mist-dim">{membership.durationDays} days</p></td>
                      <td className={tdClass}><StatusBadge status={membership.type} /></td>
                      <td className={tdClass}>{formatDate(membership.startDate)} → {formatDate(membership.endDate)}</td>
                      <td className={tdClass}>{money(membership.netAmount)}</td>
                      <td className={tdClass}>{membership.invoiceNumber ? <Link className="text-volt hover:underline" to={`/invoices/${encodeURIComponent(membership.invoiceNumber)}`}>{membership.invoiceNumber}</Link> : "—"}</td>
                      <td className={tdClass}><StatusBadge status={membership.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <EmptyState title="No memberships" description="Add a membership to start tracking this member's training periods." />
          )}
        </Card>
      ) : null}

      {tab === "invoices" ? (
        <Card>
          <CardHeader title="Invoices" description="Amounts are calculated by the backend; open an invoice to print or record a payment." action={<Link to="/invoices" className="text-xs text-volt hover:underline">All invoices</Link>} />
          {data.invoices.length ? (
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Date</th>
                    <th className={thClass}>Total</th>
                    <th className={thClass}>Paid</th>
                    <th className={thClass}>Balance</th>
                    <th className={thClass}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((invoice) => (
                    <tr key={invoice.invoiceNumber}>
                      <td className={tdClass}><Link className="text-volt hover:underline" to={`/invoices/${encodeURIComponent(invoice.invoiceNumber)}`}>{invoice.invoiceNumber}</Link></td>
                      <td className={tdClass}>{formatDate(invoice.invoiceDate)}</td>
                      <td className={tdClass}>{money(invoice.total)}</td>
                      <td className={tdClass}>{money(invoice.paidAmount)}</td>
                      <td className={tdClass}>{money(invoice.balance)}</td>
                      <td className={tdClass}><StatusBadge status={invoice.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <EmptyState title="No invoices" description="Invoices are created automatically with memberships, or manually from the Invoices page." />
          )}
        </Card>
      ) : null}

      {tab === "payments" ? (
        <Card>
          <CardHeader title="Payments" description="Money received against this member's invoices." action={<Link to="/payments" className="text-xs text-volt hover:underline">All payments</Link>} />
          {data.payments.length ? (
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Payment</th>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Date</th>
                    <th className={thClass}>Method</th>
                    <th className={thClass}>Reference</th>
                    <th className={thClass}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((payment) => (
                    <tr key={payment.paymentId}>
                      <td className={tdClass}>{payment.paymentId}</td>
                      <td className={tdClass}><Link className="text-volt hover:underline" to={`/invoices/${encodeURIComponent(payment.invoiceNumber)}`}>{payment.invoiceNumber}</Link></td>
                      <td className={tdClass}>{formatDate(payment.paymentDate)}</td>
                      <td className={tdClass}>{payment.method}</td>
                      <td className={tdClass}>{payment.reference || "—"}</td>
                      <td className={`${tdClass} text-ok`}>{money(payment.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <EmptyState title="No payments" description="Payments recorded against this member's invoices will appear here." />
          )}
        </Card>
      ) : null}

      {tab === "reminders" ? (
        <Card>
          <CardHeader title="WhatsApp reminders" description="Opened links are not the same as confirmed sent messages." action={<Link to="/reminder-logs" className="text-xs text-volt hover:underline">Reminder logs</Link>} />
          {data.reminders.length ? (
            <ul className="divide-y divide-line-soft">
              {data.reminders.map((log) => (
                <li key={log.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={log.reminderType} />
                    <StatusBadge status={log.status} />
                    <span className="text-[11px] text-mist-dim">{log.mode} · {formatDateTime(log.sentAt || log.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-mist">{log.message || "No message recorded."}</p>
                  {log.error ? <p className="mt-1 text-[11px] text-danger">{log.error}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No reminders yet" description="Manual and automatic WhatsApp reminders for this member will be logged here." />
          )}
        </Card>
      ) : null}

      <MemberFormModal open={editing} onClose={() => setEditing(false)} member={member} onSaved={() => void refreshAll()} />
      <AddMembershipModal
        open={addingMembership}
        onClose={() => setAddingMembership(false)}
        member={member}
        onSaved={() => {
          setAddingMembership(false);
          void refreshAll();
        }}
      />
      <ConfirmDialog
        open={archiving}
        onClose={() => setArchiving(false)}
        onConfirm={() => void archive()}
        loading={busy}
        title="Archive this member?"
        confirmLabel="Archive member"
        message={
          <>
            <strong className="text-cream">{member.fullName}</strong> will be hidden from the active register. Memberships, invoices and payments are kept and can be restored.
          </>
        }
      />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-3">
      <dt className="text-xs text-mist-dim">{label}</dt>
      <dd className="text-right text-sm text-cream">{value || "—"}</dd>
    </div>
  );
}

function AddMembershipModal({
  open,
  onClose,
  member,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  member: Member;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [planId, setPlanId] = useState("");
  const [startDate, setStartDate] = useState(todayIso());
  const [durationDays, setDurationDays] = useState("");
  const [planPrice, setPlanPrice] = useState("");
  const [discount, setDiscount] = useState("");
  const [taxPercent, setTaxPercent] = useState("0");
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const plansQuery = useQuery({
    queryKey: ["plans", "active"],
    queryFn: () => api<{ items: Plan[] }>("getPlans", { includeInactive: false }),
    enabled: open,
  });
  const plans = plansQuery.data?.items || [];
  const plan = plans.find((item) => item.id === planId) || null;
  const custom = plan?.durationDays === 0;
  const days = plan ? (custom ? Number(durationDays) || 0 : plan.durationDays) : 0;
  const price = Number(planPrice !== "" ? planPrice : plan?.price ?? 0) || 0;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!planId) {
      setError("Choose a plan.");
      return;
    }
    if (custom && !Number(durationDays)) {
      setError("Enter the number of days for this custom membership.");
      return;
    }
    setSaving(true);
    try {
      const paid = Number(amountPaid) || 0;
      await api("createMembership", {
        memberId: member.memberId,
        planId,
        startDate,
        durationDays: custom ? Number(durationDays) : undefined,
        planPrice: price,
        discount: Number(discount) || 0,
        taxPercent: Number(taxPercent) || 0,
        payment: paid > 0 ? { amount: paid, method: paymentMethod, paymentDate: todayIso() } : undefined,
        requestKey: requestKey(),
      });
      toast.success(`Membership created for ${member.fullName}.`);
      onSaved();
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
      title="Add membership"
      description="Creates a new membership, invoice and optional payment. This does not replace any previous period."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button form="add-membership-form" type="submit" loading={saving} icon={<CalendarPlus className="h-4 w-4" />}>Create membership</Button>
        </>
      }
    >
      <form id="add-membership-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Plan" required className="sm:col-span-2">
          <Select value={planId} onChange={(e) => {
            const next = plans.find((item) => item.id === e.target.value);
            setPlanId(e.target.value);
            setPlanPrice(next ? String(next.price) : "");
            setDurationDays(next && next.durationDays === 0 ? durationDays : "");
          }} required>
            <option value="">{plansQuery.isLoading ? "Loading plans…" : "Select a plan"}</option>
            {plans.map((item) => (
              <option key={item.id} value={item.id}>{item.name} · {item.durationDays === 0 ? "custom" : `${item.durationDays} days`} · {money(item.price)}</option>
            ))}
          </Select>
        </Field>
        <Field label="Start date" required hint={days > 0 ? `Ends ${formatDate(addDaysIso(startDate, days - 1))}` : undefined}>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </Field>
        {custom ? (
          <Field label="Custom duration (days)" required>
            <Input type="number" min="1" max="3650" value={durationDays} onChange={(e) => setDurationDays(e.target.value)} required />
          </Field>
        ) : (
          <Field label="Price" required>
            <Input type="number" min="0" step="0.01" value={planPrice} onChange={(e) => setPlanPrice(e.target.value)} />
          </Field>
        )}
        <Field label="Discount">
          <Input type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" />
        </Field>
        <Field label="Tax percent">
          <Input type="number" min="0" max="100" step="0.01" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} />
        </Field>
        <Field label="Amount paid now" hint="Leave 0 to keep the invoice unpaid.">
          <Input type="number" min="0" step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder="0" />
        </Field>
        <Field label="Payment method">
          <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            {PAYMENT_METHODS.map((method) => <option key={method} value={method}>{method}</option>)}
          </Select>
        </Field>
        {plan ? (
          <p className="rounded-xl border border-line bg-ink-soft px-3 py-2.5 text-xs text-mist sm:col-span-2">
            Invoice subtotal <span className="text-cream">{money(price)}</span>, discount <span className="text-cream">{money(Number(discount) || 0)}</span>.
          </p>
        ) : null}
        {error ? <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger sm:col-span-2">{error}</p> : null}
      </form>
    </Modal>
  );
}
