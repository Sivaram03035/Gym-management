import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Download, MessageCircle, RefreshCw } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Paginated, ReminderLog } from "@/lib/types";
import {
  Badge,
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
import { useDebouncedValue } from "@/lib/hooks";
import { exportCsv } from "@/lib/export";
import { formatDateTime } from "@/lib/utils";

interface LogsResponse extends Paginated<ReminderLog> {
  summary: { total: number; opened: number; sent: number; delivered: number; failed: number; skipped: number };
  filters: { statuses: string[]; modes: string[]; types: string[] };
}

export default function ReminderLogs() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [confirming, setConfirming] = useState("");
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ["reminder-logs", { debouncedSearch, status, mode, type, from, to, page }],
    queryFn: () =>
      api<LogsResponse>("getReminderLogs", {
        search: debouncedSearch,
        status,
        mode,
        type,
        from,
        to,
        page,
        pageSize: 25,
      }),
    placeholderData: (previous) => previous,
  });

  const data = query.data;
  const rows = data?.items ?? [];

  const confirmSent = async (logId: string) => {
    setConfirming(logId);
    try {
      await api("confirmManualReminder", { logId });
      toast.success("Reminder marked as sent.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["reminder-logs"] }),
        queryClient.invalidateQueries({ queryKey: ["whatsapp"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setConfirming("");
    }
  };

  const exportList = async () => {
    setExporting(true);
    try {
      const result = await api<LogsResponse>("getReminderLogs", {
        search: debouncedSearch,
        status,
        mode,
        type,
        from,
        to,
        page: 1,
        pageSize: 5000,
      });
      exportCsv(
        "new-warriors-reminder-logs",
        [
          { key: "createdAt", label: "Logged at" },
          { key: "memberId", label: "Member ID" },
          { key: "memberName", label: "Member" },
          { key: "phoneDisplay", label: "WhatsApp" },
          { key: "reminderType", label: "Type" },
          { key: "mode", label: "Mode" },
          { key: "status", label: "Status" },
          { key: "sentAt", label: "Sent at" },
          { key: "confirmedBy", label: "Confirmed by" },
          { key: "message", label: "Message" },
          { key: "error", label: "Error" },
        ],
        result.items as unknown as Array<Record<string, string | number>>
      );
      toast.success(`${result.items.length} log entries exported.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Reminders"
        title="Reminder logs"
        description="A complete history of manual and automatic WhatsApp reminders, including the difference between opened, confirmed and delivered."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => void exportList()} loading={exporting}>CSV</Button>
            <Link to="/whatsapp">
              <Button size="sm" icon={<MessageCircle className="h-4 w-4" />}>Reminders</Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total" value={data?.summary.total ?? "—"} tone="volt" />
        <StatCard label="Opened" value={data?.summary.opened ?? "—"} tone="warn" />
        <StatCard label="Sent" value={data?.summary.sent ?? "—"} tone="ok" />
        <StatCard label="Delivered" value={data?.summary.delivered ?? "—"} tone="ok" />
        <StatCard label="Failed" value={data?.summary.failed ?? "—"} tone={(data?.summary.failed ?? 0) > 0 ? "danger" : "neutral"} />
        <StatCard label="Skipped" value={data?.summary.skipped ?? "—"} tone="neutral" />
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search member, phone, invoice, message…" className="min-w-[230px] flex-1" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-auto" aria-label="Status">
            <option value="">All statuses</option>
            {(data?.filters.statuses || []).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select value={mode} onChange={(e) => { setMode(e.target.value); setPage(1); }} className="w-auto" aria-label="Mode">
            <option value="">All modes</option>
            {(data?.filters.modes || []).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="w-auto" aria-label="Type">
            <option value="">All types</option>
            {(data?.filters.types || ["Expiry", "Payment"]).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Field label="From"><Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-9" /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="h-9" /></Field>
          <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void query.refetch()} loading={query.isFetching}>Refresh</Button>
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Loading reminder logs…" />
        ) : query.isError ? (
          <div className="p-4"><ErrorBlock message="Reminder logs could not be loaded." onRetry={() => void query.refetch()} /></div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No reminder logs match these filters"
            description="Open a manual reminder or run automatic reminders to create log entries."
            icon={<MessageCircle className="h-5 w-5" />}
            action={<Link to="/whatsapp"><Button size="sm">Go to reminders</Button></Link>}
          />
        ) : (
          <>
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Logged</th>
                    <th className={thClass}>Member</th>
                    <th className={thClass}>Type</th>
                    <th className={thClass}>Mode</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Message / error</th>
                    <th className={thClass}>Confirmed by</th>
                    <th className={`${thClass} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((log) => (
                    <tr key={log.id} className="hover:bg-panel-3/40">
                      <td className={tdClass}>{formatDateTime(log.createdAt)}{log.sentAt ? <p className="text-[11px] text-mist-dim">sent {formatDateTime(log.sentAt)}</p> : null}</td>
                      <td className={tdClass}>
                        <Link to={`/members/${encodeURIComponent(log.memberId)}`} className="text-cream hover:text-volt">{log.memberName || log.memberId}</Link>
                        <p className="text-[11px] text-mist-dim">{log.phoneDisplay || log.phone}</p>
                      </td>
                      <td className={tdClass}><Badge tone={log.reminderType === "Payment" ? "warn" : "volt"}>{log.reminderType}</Badge></td>
                      <td className={tdClass}>{log.mode}</td>
                      <td className={tdClass}>
                        <Badge tone={log.status === "Opened" ? "warn" : log.status === "Failed" ? "danger" : log.status === "Skipped" ? "neutral" : "ok"} dot>
                          {log.status}
                        </Badge>
                        {log.attemptCount && log.attemptCount > 1 ? <p className="mt-1 text-[11px] text-mist-dim">{log.attemptCount} attempts</p> : null}
                      </td>
                      <td className={`${tdClass} max-w-[340px]`}>
                        <p className="line-clamp-3 whitespace-pre-line text-[11px] leading-relaxed">{log.message || "—"}</p>
                        {log.error ? <p className="mt-1 text-[11px] text-danger">{log.error}</p> : null}
                      </td>
                      <td className={tdClass}>{log.confirmedBy || "—"}</td>
                      <td className={`${tdClass} text-right`}>
                        {log.mode === "Manual" && log.status === "Opened" ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<CheckCheck className="h-3.5 w-3.5" />}
                            loading={confirming === log.id}
                            onClick={() => void confirmSent(log.id)}
                          >
                            Mark sent
                          </Button>
                        ) : (
                          <span className="text-[11px] text-mist-dim">—</span>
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
    </div>
  );
}
