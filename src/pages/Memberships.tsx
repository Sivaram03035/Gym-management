import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CalendarClock, CalendarPlus, RefreshCw } from "lucide-react";
import { api, errorMessage, requestKey } from "@/lib/api";
import type { Membership, Paginated } from "@/lib/types";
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
  tdClass,
  thClass,
  tableClass,
  useToast,
} from "@/components/ui";
import { useDebouncedValue } from "@/lib/hooks";
import { daysLabel, formatDate, money } from "@/lib/utils";

interface MembershipsResponse extends Paginated<Membership> {
  summary: { total: number; active: number; expired: number; cancelled: number; startingSoon: number; netRevenue: number };
  plans: string[];
  types: string[];
}

export default function Memberships() {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState("");
  const [plan, setPlan] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [extending, setExtending] = useState<Membership | null>(null);
  const [cancelling, setCancelling] = useState<Membership | null>(null);
  const [extendDays, setExtendDays] = useState("30");
  const [cancelReason, setCancelReason] = useState("");
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ["memberships", { debouncedSearch, status, plan, type, page }],
    queryFn: () =>
      api<MembershipsResponse>("getMemberships", {
        search: debouncedSearch,
        status,
        plan,
        type,
        page,
        pageSize: 25,
      }),
    placeholderData: (previous) => previous,
  });

  const data = query.data;
  const rows = data?.items ?? [];

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["memberships"] }),
      queryClient.invalidateQueries({ queryKey: ["members"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["invoices"] }),
    ]);
  };

  const extend = async () => {
    if (!extending) return;
    const days = Number(extendDays);
    if (!Number.isFinite(days) || days < 1) {
      toast.error("Enter a number of days greater than zero.");
      return;
    }
    setBusy(true);
    try {
      await api("extendMembership", { membershipId: extending.membershipId, days, requestKey: requestKey() }, { timeoutMs: 90_000 });
      toast.success(`${extending.membershipId} was extended by ${days} days.`);
      setExtending(null);
      await invalidate();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!cancelling) return;
    setBusy(true);
    try {
      await api("cancelMembership", { membershipId: cancelling.membershipId, reason: cancelReason.trim() });
      toast.success(`${cancelling.membershipId} was cancelled. The history row was kept.`);
      setCancelling(null);
      setCancelReason("");
      await invalidate();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Front desk"
        title="Memberships"
        description="Every membership period is kept as its own row. Renewal continues from the latest period without overwriting history."
        actions={
          <Link to="/members">
            <Button size="sm" icon={<CalendarPlus className="h-4 w-4" />}>Start from a member</Button>
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Periods" value={data?.summary.total ?? "—"} icon={<CalendarClock className="h-5 w-5" />} tone="volt" />
        <StatCard label="Active" value={data?.summary.active ?? "—"} tone="ok" />
        <StatCard label="Starting soon" value={data?.summary.startingSoon ?? "—"} hint="Next 7 days" tone="info" />
        <StatCard label="Net revenue" value={money(data?.summary.netRevenue ?? 0)} tone="ok" />
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search membership, member, plan…" className="min-w-[230px] flex-1" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-auto" aria-label="Status">
            <option value="">All statuses</option>
            {["Active", "Expired", "Cancelled"].map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }} className="w-auto" aria-label="Plan">
            <option value="">All plans</option>
            {(data?.plans || []).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="w-auto" aria-label="Type">
            <option value="">All types</option>
            {(data?.types || ["New", "Renewal", "Extension"]).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void query.refetch()} loading={query.isFetching}>Refresh</Button>
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Loading memberships…" />
        ) : query.isError ? (
          <div className="p-4"><ErrorBlock message="Memberships could not be loaded." onRetry={() => void query.refetch()} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No memberships match these filters" description="Add a member with a first membership, or adjust the search." icon={<CalendarClock className="h-5 w-5" />} action={<Link to="/members/new"><Button size="sm" icon={<CalendarPlus className="h-4 w-4" />}>Add member</Button></Link>} />
        ) : (
          <>
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Membership</th>
                    <th className={thClass}>Member</th>
                    <th className={thClass}>Plan</th>
                    <th className={thClass}>Type</th>
                    <th className={thClass}>Period</th>
                    <th className={thClass}>Net</th>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Status</th>
                    <th className={`${thClass} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((membership) => (
                    <tr key={membership.membershipId} className="hover:bg-panel-3/40">
                      <td className={tdClass}>
                        <p className="text-cream">{membership.membershipId}</p>
                        {membership.previousMembershipId ? <p className="text-[10px] text-mist-dim">after {membership.previousMembershipId}</p> : null}
                      </td>
                      <td className={tdClass}>
                        <Link to={`/members/${encodeURIComponent(membership.memberId)}`} className="text-cream hover:text-volt">{membership.memberName || membership.memberId}</Link>
                        <p className="text-[11px] text-mist-dim">{membership.memberId}</p>
                      </td>
                      <td className={tdClass}>{membership.plan}<p className="text-[11px] text-mist-dim">{membership.durationDays} days</p></td>
                      <td className={tdClass}><StatusBadge status={membership.type} /></td>
                      <td className={tdClass}>
                        {formatDate(membership.startDate)} → {formatDate(membership.endDate)}
                        {membership.status === "Active" ? <p className="text-[11px] text-mist-dim">{daysLabel(membership.daysRemaining)}</p> : null}
                      </td>
                      <td className={tdClass}>{money(membership.netAmount)}</td>
                      <td className={tdClass}>{membership.invoiceNumber ? <Link to={`/invoices/${encodeURIComponent(membership.invoiceNumber)}`} className="text-volt hover:underline">{membership.invoiceNumber}</Link> : "—"}</td>
                      <td className={tdClass}><StatusBadge status={membership.status} /></td>
                      <td className={`${tdClass} text-right`}>
                        <div className="flex items-center justify-end gap-1">
                          {membership.status !== "Cancelled" ? (
                            <>
                              <Button variant="ghost" size="icon" title="Renew" onClick={() => navigate(`/memberships/renew/${encodeURIComponent(membership.memberId)}`)}>
                                <RefreshCw className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" title="Extend by days" onClick={() => { setExtending(membership); setExtendDays("30"); }}>
                                <CalendarPlus className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" title="Cancel membership" onClick={() => { setCancelling(membership); setCancelReason(""); }}>
                                <Ban className="h-3.5 w-3.5 text-danger" />
                              </Button>
                            </>
                          ) : null}
                        </div>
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

      <Modal
        open={Boolean(extending)}
        onClose={() => setExtending(null)}
        title="Extend membership"
        description={extending ? `${extending.membershipId} · ${extending.plan} · currently ends ${formatDate(extending.endDate)}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setExtending(null)} disabled={busy}>Cancel</Button>
            <Button onClick={() => void extend()} loading={busy}>Extend membership</Button>
          </>
        }
      >
        <Field label="Additional days" required hint="An extension is recorded as a new linked period; the original row is not changed.">
          <Input type="number" min="1" max="3650" value={extendDays} onChange={(e) => setExtendDays(e.target.value)} />
        </Field>
      </Modal>

      <Modal
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        title="Cancel membership"
        description={cancelling ? `${cancelling.membershipId} · ${cancelling.memberName || cancelling.memberId}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelling(null)} disabled={busy}>Keep membership</Button>
            <Button variant="danger" onClick={() => void cancel()} loading={busy} icon={<Ban className="h-4 w-4" />}>Cancel membership</Button>
          </>
        }
      >
        <p className="mb-3 text-xs leading-relaxed text-mist">Cancelling keeps the membership row for history but marks it cancelled. Invoices and payments are not deleted.</p>
        <Field label="Reason" required hint="Recorded in the audit log.">
          <Input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="e.g. Member relocated" />
        </Field>
      </Modal>
    </div>
  );
}
