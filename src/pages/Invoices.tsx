import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, IndianRupee, Plus, RefreshCw } from "lucide-react";
import { api, errorMessage, requestKey } from "@/lib/api";
import type { Invoice, Paginated } from "@/lib/types";
import {
  Button,
  Card,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
  StatusBadge,
  TableScroll,
  Textarea,
  tdClass,
  thClass,
  tableClass,
  useToast,
} from "@/components/ui";
import { RecordPaymentModal } from "@/components/forms";
import { useDebouncedValue } from "@/lib/hooks";
import { exportCsv } from "@/lib/export";
import { formatDate, money, todayIso } from "@/lib/utils";

interface InvoicesResponse extends Paginated<Invoice> {
  summary: { count: number; billed: number; collected: number; outstanding: number; unpaid: number; partial: number; paid: number };
  members: Array<{ memberId: string; fullName: string }>;
}

export default function Invoices() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [paymentStatus, setPaymentStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [outstandingOnly, setOutstandingOnly] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [page, setPage] = useState(1);
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [creating, setCreating] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ["invoices", { debouncedSearch, paymentStatus, from, to, outstandingOnly, memberId, page }],
    queryFn: () =>
      api<InvoicesResponse>("getInvoices", {
        search: debouncedSearch,
        paymentStatus,
        from,
        to,
        outstandingOnly,
        memberId,
        page,
        pageSize: 25,
      }),
    placeholderData: (previous) => previous,
  });

  const data = query.data;
  const rows = data?.items ?? [];

  const resetPage = () => setPage(1);

  const exportList = async () => {
    setExporting(true);
    try {
      const result = await api<InvoicesResponse>("getInvoices", {
        search: debouncedSearch,
        paymentStatus,
        from,
        to,
        outstandingOnly,
        memberId,
        page: 1,
        pageSize: 5000,
      });
      exportCsv(
        "new-warriors-invoices",
        [
          { key: "invoiceNumber", label: "Invoice" },
          { key: "invoiceDate", label: "Date" },
          { key: "memberId", label: "Member ID" },
          { key: "memberName", label: "Member" },
          { key: "plan", label: "Plan" },
          { key: "subtotal", label: "Subtotal" },
          { key: "discount", label: "Discount" },
          { key: "tax", label: "Tax" },
          { key: "total", label: "Total" },
          { key: "paidAmount", label: "Paid" },
          { key: "balance", label: "Balance" },
          { key: "paymentStatus", label: "Status" },
        ],
        result.items as unknown as Array<Record<string, string | number>>
      );
      toast.success(`${result.items.length} invoices exported.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Front desk"
        title="Invoices"
        description="Membership invoices are created automatically. Standalone invoices are available for one-off charges."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => void exportList()} loading={exporting}>CSV</Button>
            <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New invoice</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Billed" value={money(data?.summary.billed ?? 0)} hint={`${data?.summary.count ?? 0} invoices in filter`} icon={<FileText className="h-5 w-5" />} tone="info" />
        <StatCard label="Collected" value={money(data?.summary.collected ?? 0)} tone="ok" />
        <StatCard label="Outstanding" value={money(data?.summary.outstanding ?? 0)} hint={`${(data?.summary.unpaid ?? 0) + (data?.summary.partial ?? 0)} open`} icon={<IndianRupee className="h-5 w-5" />} tone={(data?.summary.outstanding ?? 0) > 0 ? "warn" : "ok"} />
        <StatCard label="Paid invoices" value={data?.summary.paid ?? "—"} tone="ok" />
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <SearchInput value={search} onChange={(value) => { setSearch(value); resetPage(); }} placeholder="Search invoice, member, phone…" className="min-w-[220px] flex-1" />
          <Select value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value); resetPage(); }} className="w-auto" aria-label="Payment status">
            <option value="">All statuses</option>
            {["Unpaid", "Partial", "Paid"].map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select value={memberId} onChange={(e) => { setMemberId(e.target.value); resetPage(); }} className="w-auto max-w-[190px]" aria-label="Member">
            <option value="">All members</option>
            {(data?.members || []).map((member) => <option key={member.memberId} value={member.memberId}>{member.fullName}</option>)}
          </Select>
          <Field label="From"><Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); resetPage(); }} className="h-9" /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(e) => { setTo(e.target.value); resetPage(); }} className="h-9" /></Field>
          <label className="flex items-center gap-2 pb-2 text-xs text-mist">
            <input type="checkbox" checked={outstandingOnly} onChange={(e) => { setOutstandingOnly(e.target.checked); resetPage(); }} className="h-4 w-4 accent-[#c8f24e]" />
            Outstanding only
          </label>
          <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void query.refetch()} loading={query.isFetching}>Refresh</Button>
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Loading invoices…" />
        ) : query.isError ? (
          <div className="p-4"><ErrorBlock message="Invoices could not be loaded." onRetry={() => void query.refetch()} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No invoices match these filters" description="Create a membership to generate an invoice, or raise a standalone invoice." icon={<FileText className="h-5 w-5" />} action={<Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New invoice</Button>} />
        ) : (
          <>
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Member</th>
                    <th className={thClass}>Plan</th>
                    <th className={thClass}>Total</th>
                    <th className={thClass}>Paid</th>
                    <th className={thClass}>Balance</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Date</th>
                    <th className={`${thClass} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((invoice) => (
                    <tr key={invoice.invoiceNumber} className="hover:bg-panel-3/40">
                      <td className={tdClass}><Link to={`/invoices/${encodeURIComponent(invoice.invoiceNumber)}`} className="font-medium text-volt hover:underline">{invoice.invoiceNumber}</Link></td>
                      <td className={tdClass}>
                        <Link to={`/members/${encodeURIComponent(invoice.memberId)}`} className="text-cream hover:text-volt">{invoice.memberName || invoice.memberId}</Link>
                        <p className="text-[11px] text-mist-dim">{invoice.memberId}</p>
                      </td>
                      <td className={tdClass}>{invoice.plan || "—"}</td>
                      <td className={tdClass}>{money(invoice.total)}</td>
                      <td className={tdClass}>{money(invoice.paidAmount)}</td>
                      <td className={`${tdClass} ${invoice.balance > 0 ? "text-warn" : "text-mist-dim"}`}>{money(invoice.balance)}</td>
                      <td className={tdClass}><StatusBadge status={invoice.paymentStatus} /></td>
                      <td className={tdClass}>{formatDate(invoice.invoiceDate)}</td>
                      <td className={`${tdClass} text-right`}>
                        {invoice.balance > 0 ? (
                          <Button variant="ghost" size="sm" icon={<IndianRupee className="h-3.5 w-3.5" />} onClick={() => setPaying(invoice)}>Pay</Button>
                        ) : (
                          <Link to={`/invoices/${encodeURIComponent(invoice.invoiceNumber)}`} className="text-[11px] text-mist hover:text-cream">View</Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            {data ? <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} pageSize={data.pagination.pageSize} onPageChange={setPage} /> : null}
          </>
        )}
      </Card>

      <RecordPaymentModal
        open={Boolean(paying)}
        onClose={() => setPaying(null)}
        target={paying ? { invoiceNumber: paying.invoiceNumber, balance: paying.balance, total: paying.total, memberName: paying.memberName, memberId: paying.memberId } : null}
        onSuccess={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["invoices"] }),
            queryClient.invalidateQueries({ queryKey: ["payments"] }),
            queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            queryClient.invalidateQueries({ queryKey: ["member"] }),
          ]);
        }}
      />

      <CreateInvoiceModal
        open={creating}
        onClose={() => setCreating(false)}
        members={data?.members || []}
        onCreated={async (invoice) => {
          setCreating(false);
          toast.success(`Invoice ${invoice.invoiceNumber} was created.`);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["invoices"] }),
            queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            queryClient.invalidateQueries({ queryKey: ["member"] }),
          ]);
        }}
      />
    </div>
  );
}

function CreateInvoiceModal({
  open,
  onClose,
  members,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  members: Array<{ memberId: string; fullName: string }>;
  onCreated: (invoice: Invoice) => void;
}) {
  const [memberId, setMemberId] = useState("");
  const [subtotal, setSubtotal] = useState("");
  const [discount, setDiscount] = useState("");
  const [taxPercent, setTaxPercent] = useState("0");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(todayIso());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const total = Math.max(0, (Number(subtotal) || 0) - (Number(discount) || 0)) * (1 + (Number(taxPercent) || 0) / 100);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!memberId) {
      setError("Choose the member this invoice belongs to.");
      return;
    }
    if (!Number(subtotal) || Number(subtotal) <= 0) {
      setError("Enter an invoice amount greater than zero.");
      return;
    }
    setSaving(true);
    try {
      const result = await api<{ invoice: Invoice }>("createInvoice", {
        memberId,
        subtotal: Number(subtotal),
        discount: Number(discount) || 0,
        taxPercent: Number(taxPercent) || 0,
        invoiceDate: date,
        notes: notes.trim(),
        requestKey: requestKey(),
      });
      onCreated(result.invoice);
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
      title="New invoice"
      description="For one-off charges. Membership renewals create their own invoice automatically."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button form="invoice-form" type="submit" loading={saving}>Create invoice</Button>
        </>
      }
    >
      <form id="invoice-form" onSubmit={submit} className="space-y-4">
        <Field label="Member" required>
          <Select value={memberId} onChange={(e) => setMemberId(e.target.value)} required>
            <option value="">Select a member</option>
            {members.map((member) => <option key={member.memberId} value={member.memberId}>{member.fullName} · {member.memberId}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Subtotal" required>
            <Input type="number" min="0.01" step="0.01" value={subtotal} onChange={(e) => setSubtotal(e.target.value)} required />
          </Field>
          <Field label="Invoice date" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Discount">
            <Input type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Tax percent">
            <Input type="number" min="0" max="100" step="0.01" value={taxPercent} onChange={(e) => setTaxPercent(e.target.value)} />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="What is this invoice for?" />
        </Field>
        <p className="flex items-center justify-between rounded-xl border border-line bg-ink-soft px-3 py-2.5 text-sm text-mist">
          <span>Estimated total</span>
          <span className="font-semibold text-volt">{money(total)}</span>
        </p>
        {error ? <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">{error}</p> : null}
      </form>
    </Modal>
  );
}
