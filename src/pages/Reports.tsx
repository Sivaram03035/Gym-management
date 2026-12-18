import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download, FileSpreadsheet, FileText, Printer, RefreshCw } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { ReportResult } from "@/lib/types";
import {
  Button,
  Card,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  StatCard,
  TableScroll,
  tdClass,
  thClass,
  tableClass,
  useToast,
} from "@/components/ui";
import { exportCsv, exportExcel, exportPdf, printTable } from "@/lib/export";
import { formatDate, todayIso } from "@/lib/utils";

const REPORTS = [
  { value: "financial", label: "Financial", description: "Collections, expenses and net position over the selected period." },
  { value: "members", label: "Members", description: "The member register with plan, expiry and status." },
  { value: "memberships", label: "Memberships", description: "Membership periods that started in the selected range." },
  { value: "expenses", label: "Expenses", description: "Every recorded expense in the selected range." },
  { value: "outstanding", label: "Outstanding", description: "Unpaid and partially paid invoices with balances due." },
  { value: "reminders", label: "Reminders", description: "WhatsApp reminder activity, modes and outcomes." },
];

export default function Reports() {
  const toast = useToast();
  const firstOfMonth = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  }, []);
  const [report, setReport] = useState("financial");
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(todayIso());

  const query = useQuery({
    queryKey: ["reports", { report, from, to }],
    queryFn: () => api<ReportResult>("getReports", { report, from, to }),
  });

  const active = REPORTS.find((item) => item.value === report) || REPORTS[0];
  const data = query.data;
  const subtitle = data ? `${formatDate(data.range.from)} → ${formatDate(data.range.to)}` : "";

  const columns = data?.columns || [];
  const rows = data?.rows || [];

  const guard = () => {
    if (!data || rows.length === 0) {
      toast.error("There are no rows to export for this report and range.");
      return false;
    }
    return true;
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        description="Every report is generated from the live sheets. Export to CSV, Excel or PDF, or print a clean copy."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => data && guard() && exportCsv(`nwg-${report}`, columns, rows)}>CSV</Button>
            <Button variant="outline" size="sm" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={() => data && guard() && exportExcel(`nwg-${report}`, columns, rows, data.title)}>Excel</Button>
            <Button variant="outline" size="sm" icon={<FileText className="h-4 w-4" />} onClick={() => data && guard() && exportPdf(columns, rows, { title: data.title, subtitle, summary: data.summary, filename: `nwg-${report}` })}>PDF</Button>
            <Button size="sm" icon={<Printer className="h-4 w-4" />} onClick={() => data && guard() && printTable(columns, rows, { title: data.title, subtitle, summary: data.summary })}>Print</Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <Field label="Report" className="min-w-[200px]">
            <select
              value={report}
              onChange={(e) => setReport(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-ink-soft px-3.5 text-sm text-cream focus:border-volt/60"
            >
              {REPORTS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </Field>
          <Field label="From"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><Input type="date" value={to} min={from} max={todayIso()} onChange={(e) => setTo(e.target.value)} /></Field>
          <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void query.refetch()} loading={query.isFetching}>Run report</Button>
          <p className="ml-auto max-w-sm pb-2 text-[11px] text-mist-dim">{active.description}</p>
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Building report…" />
        ) : query.isError ? (
          <div className="p-4"><ErrorBlock message={errorMessage(query.error)} onRetry={() => void query.refetch()} /></div>
        ) : data ? (
          <div className="space-y-5 p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {data.summary.map((item) => (
                <StatCard key={item.label} label={item.label} value={item.value} tone="volt" />
              ))}
            </div>

            {columns.length && rows.length ? (
              <div className="overflow-hidden rounded-xl border border-line">
                <TableScroll>
                  <table className={tableClass}>
                    <thead>
                      <tr>
                        <th className={thClass}>#</th>
                        {columns.map((column) => (
                          <th key={column.key} className={thClass}>{column.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => (
                        <tr key={index} className="hover:bg-panel-3/40">
                          <td className={`${tdClass} text-mist-dim`}>{index + 1}</td>
                          {columns.map((column) => (
                            <td key={column.key} className={tdClass}>{renderCell(row[column.key])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableScroll>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-line px-6 py-12 text-center">
                <BarChart3 className="h-7 w-7 text-mist-dim" />
                <p className="text-sm text-mist">No rows for this report in the selected range.</p>
                <p className="text-xs text-mist-dim">Adjust the dates or choose another report.</p>
              </div>
            )}
            <p className="text-[11px] text-mist-dim">Generated {formatDate(data.generatedAt)} · {rows.length} row(s) · amounts in ₹</p>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

function renderCell(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return <span className="text-mist-dim">—</span>;
  return String(value);
}
