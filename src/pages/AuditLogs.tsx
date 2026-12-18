import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, RefreshCw, ScrollText } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { AuditEntry, Paginated } from "@/lib/types";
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
import { formatDateTime, truncate } from "@/lib/utils";

interface AuditResponse extends Paginated<AuditEntry> {
  filters: { modules: string[]; actions: string[] };
}

export default function AuditLogs() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [module, setModule] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [result, setResult] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [expanded, setExpanded] = useState<string>("");

  const query = useQuery({
    queryKey: ["audit-logs", { debouncedSearch, module, actionFilter, result, from, to, page }],
    queryFn: () =>
      api<AuditResponse>("getAuditLogs", {
        search: debouncedSearch,
        module,
        actionFilter,
        result,
        from,
        to,
        page,
        pageSize: 50,
      }),
    placeholderData: (previous) => previous,
  });

  const data = query.data;
  const rows = data?.items ?? [];

  const exportList = async () => {
    setExporting(true);
    try {
      const all = await api<AuditResponse>("getAuditLogs", {
        search: debouncedSearch,
        module,
        actionFilter,
        result,
        from,
        to,
        page: 1,
        pageSize: 5000,
      });
      exportCsv(
        "new-warriors-audit-logs",
        [
          { key: "timestamp", label: "Timestamp" },
          { key: "adminName", label: "Admin" },
          { key: "action", label: "Action" },
          { key: "module", label: "Module" },
          { key: "recordId", label: "Record" },
          { key: "result", label: "Result" },
          { key: "details", label: "Details" },
          { key: "previousValue", label: "Previous" },
          { key: "newValue", label: "New" },
        ],
        all.items as unknown as Array<Record<string, string | number>>
      );
      toast.success(`${all.items.length} audit entries exported.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Security"
        title="Audit logs"
        description="Every sensitive action is recorded with the administrator, module, record and outcome. Logs are append-only."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => void exportList()} loading={exporting}>CSV</Button>
            <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void query.refetch()} loading={query.isFetching}>Refresh</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Entries (filter)" value={data?.pagination.total ?? "—"} icon={<ScrollText className="h-5 w-5" />} tone="volt" />
        <StatCard label="Modules" value={data?.filters.modules.length ?? "—"} tone="info" />
        <StatCard label="Action types" value={data?.filters.actions.length ?? "—"} tone="neutral" />
        <StatCard label="On this page" value={rows.length} tone="neutral" />
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search admin, action, record, details…" className="min-w-[230px] flex-1" />
          <Select value={module} onChange={(e) => { setModule(e.target.value); setPage(1); }} className="w-auto" aria-label="Module">
            <option value="">All modules</option>
            {(data?.filters.modules || []).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }} className="w-auto max-w-[200px]" aria-label="Action">
            <option value="">All actions</option>
            {(data?.filters.actions || []).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select value={result} onChange={(e) => { setResult(e.target.value); setPage(1); }} className="w-auto" aria-label="Result">
            <option value="">All results</option>
            {["Success", "Denied", "Failed"].map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Field label="From"><Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-9" /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="h-9" /></Field>
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Loading audit trail…" />
        ) : query.isError ? (
          <div className="p-4"><ErrorBlock message="Audit logs could not be loaded." onRetry={() => void query.refetch()} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No audit entries match these filters" description="Actions such as sign-ins, payments, plan changes and settings updates appear here." icon={<ScrollText className="h-5 w-5" />} />
        ) : (
          <>
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Timestamp</th>
                    <th className={thClass}>Admin</th>
                    <th className={thClass}>Action</th>
                    <th className={thClass}>Module</th>
                    <th className={thClass}>Record</th>
                    <th className={thClass}>Result</th>
                    <th className={thClass}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((entry) => (
                    <tr key={entry.id || `${entry.timestamp}-${entry.action}-${entry.recordId}`} className="align-top hover:bg-panel-3/40">
                      <td className={tdClass}><span className="whitespace-nowrap">{formatDateTime(entry.timestamp)}</span></td>
                      <td className={tdClass}>
                        <p className="text-cream">{entry.adminName || "System"}</p>
                        <p className="text-[11px] text-mist-dim">{entry.adminId || "—"}</p>
                      </td>
                      <td className={tdClass}><span className="font-mono text-[11px] text-volt">{entry.action}</span></td>
                      <td className={tdClass}>{entry.module}</td>
                      <td className={tdClass}><span className="font-mono text-[11px]">{entry.recordId || "—"}</span></td>
                      <td className={tdClass}>
                        <Badge tone={entry.result === "Success" ? "ok" : entry.result === "Denied" ? "warn" : "danger"} dot>{entry.result || "—"}</Badge>
                      </td>
                      <td className={`${tdClass} max-w-[320px]`}>
                        {entry.details ? (
                          <>
                            <p className="text-[11px] leading-relaxed">{truncate(entry.details, expanded === entry.id ? 100000 : 120)}</p>
                            {entry.details.length > 120 ? (
                              <button type="button" onClick={() => setExpanded(expanded === entry.id ? "" : entry.id)} className="mt-1 text-[10px] text-volt hover:underline">
                                {expanded === entry.id ? "Show less" : "Show more"}
                              </button>
                            ) : null}
                          </>
                        ) : <span className="text-mist-dim">—</span>}
                        {expanded === entry.id && (entry.previousValue || entry.newValue) ? (
                          <div className="mt-2 space-y-1 rounded-lg border border-line-soft bg-ink-soft p-2 text-[10px]">
                            {entry.previousValue ? <p><span className="text-mist-dim">Before:</span> {entry.previousValue}</p> : null}
                            {entry.newValue ? <p><span className="text-mist-dim">After:</span> {entry.newValue}</p> : null}
                          </div>
                        ) : null}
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
