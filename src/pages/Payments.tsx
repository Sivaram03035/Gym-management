import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, IndianRupee, Plus, RefreshCw, Wallet } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Paginated, Payment } from "@/lib/types";
import {
  Button,
  Card,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
  TableScroll,
  tdClass,
  thClass,
  tableClass,
  useToast,
} from "@/components/ui";
import { PAYMENT_METHODS, RecordPaymentModal } from "@/components/forms";
import { useDebouncedValue } from "@/lib/hooks";
import { exportCsv } from "@/lib/export";
import { formatDate, money } from "@/lib/utils";

interface PaymentsResponse extends Paginated<Payment> {
  summary: { count: number; total: number; cash: number; digital: number };
  monthly: Array<{ key: string; label: string; value: number }>;
  methods: string[];
}

export default function Payments() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [recording, setRecording] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ["payments", { debouncedSearch, method, from, to, page }],
    queryFn: () => api<PaymentsResponse>("getPayments", { search: debouncedSearch, method, from, to, page, pageSize: 25 }),
    placeholderData: (previous) => previous,
  });

  const data = query.data;
  const rows = data?.items ?? [];

  const exportList = async () => {
    setExporting(true);
    try {
      const result = await api<PaymentsResponse>("getPayments", { search: debouncedSearch, method, from, to, page: 1, pageSize: 5000 });
      exportCsv(
        "new-warriors-payments",
        [
          { key: "paymentId", label: "Payment ID" },
          { key: "paymentDate", label: "Date" },
          { key: "invoiceNumber", label: "Invoice" },
          { key: "memberId", label: "Member ID" },
          { key: "memberName", label: "Member" },
          { key: "method", label: "Method" },
          { key: "reference", label: "Reference" },
          { key: "amount", label: "Amount" },
          { key: "receivedBy", label: "Received by" },
        ],
        result.items as unknown as Array<Record<string, string | number>>
      );
      toast.success(`${result.items.length} payments exported.`);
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
        title="Payments"
        description="Every payment reduces an invoice balance. Cash and digital collections are separated for daily reconciliation."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => void exportList()} loading={exporting}>CSV</Button>
            <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setRecording(true)}>Record payment</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Collected (filter)" value={money(data?.summary.total ?? 0)} hint={`${data?.summary.count ?? 0} payments`} icon={<IndianRupee className="h-5 w-5" />} tone="ok" />
        <StatCard label="Cash" value={money(data?.summary.cash ?? 0)} icon={<Wallet className="h-5 w-5" />} tone="volt" />
        <StatCard label="Digital" value={money(data?.summary.digital ?? 0)} hint="UPI, card, bank" tone="info" />
        <StatCard label="This row set" value={rows.length} hint="On this page" tone="neutral" />
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search payment, invoice, member, reference…" className="min-w-[240px] flex-1" />
          <Select value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} className="w-auto" aria-label="Method">
            <option value="">All methods</option>
            {(data?.methods || PAYMENT_METHODS).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Field label="From"><Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-9" /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="h-9" /></Field>
          <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void query.refetch()} loading={query.isFetching}>Refresh</Button>
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Loading payments…" />
        ) : query.isError ? (
          <div className="p-4"><ErrorBlock message="Payments could not be loaded." onRetry={() => void query.refetch()} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No payments match these filters" description="Record a payment against an outstanding invoice." icon={<IndianRupee className="h-5 w-5" />} action={<Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setRecording(true)}>Record payment</Button>} />
        ) : (
          <>
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Payment</th>
                    <th className={thClass}>Member</th>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Date</th>
                    <th className={thClass}>Method</th>
                    <th className={thClass}>Reference</th>
                    <th className={thClass}>Received by</th>
                    <th className={`${thClass} text-right`}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((payment) => (
                    <tr key={payment.paymentId} className="hover:bg-panel-3/40">
                      <td className={tdClass}>{payment.paymentId}</td>
                      <td className={tdClass}>
                        <Link to={`/members/${encodeURIComponent(payment.memberId || "")}`} className="text-cream hover:text-volt">{payment.memberName || payment.memberId || "—"}</Link>
                        <p className="text-[11px] text-mist-dim">{payment.memberId}</p>
                      </td>
                      <td className={tdClass}><Link to={`/invoices/${encodeURIComponent(payment.invoiceNumber)}`} className="text-volt hover:underline">{payment.invoiceNumber}</Link></td>
                      <td className={tdClass}>{formatDate(payment.paymentDate)}</td>
                      <td className={tdClass}>{payment.method}</td>
                      <td className={tdClass}>{payment.reference || "—"}</td>
                      <td className={tdClass}>{payment.receivedBy || "—"}</td>
                      <td className={`${tdClass} text-right font-medium text-ok`}>{money(payment.amount)}</td>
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
        open={recording}
        onClose={() => setRecording(false)}
        onSuccess={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["payments"] }),
            queryClient.invalidateQueries({ queryKey: ["invoices"] }),
            queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
            queryClient.invalidateQueries({ queryKey: ["member"] }),
          ]);
        }}
      />
    </div>
  );
}
