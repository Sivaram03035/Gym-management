import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, FileText, Pencil, Plus, RefreshCw, Trash2, UserPlus, Users, RotateCcw } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Member, Paginated } from "@/lib/types";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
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
import { MemberFormModal } from "@/components/forms";
import { exportCsv, exportExcel, exportPdf } from "@/lib/export";
import { useDebouncedValue } from "@/lib/hooks";
import { formatDate, formatDateShort, daysLabel, initials, money } from "@/lib/utils";

interface MembersResponse extends Paginated<Member> {
  summary: { total: number; active: number; expired: number; inactive: number; expiringSoon: number };
  plans: string[];
}

const STATUSES = ["Active", "Expired", "Inactive", "Cancelled"];

export default function Members() {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState("");
  const [plan, setPlan] = useState("");
  const [gender, setGender] = useState("");
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ["members", { debouncedSearch, status, plan, gender, includeDeleted, page }],
    queryFn: () =>
      api<MembersResponse>("getMembers", {
        search: debouncedSearch,
        status,
        plan,
        gender,
        includeDeleted,
        page,
        pageSize: 20,
        sortBy: "created",
        sortDir: "desc",
      }),
    placeholderData: (previous) => previous,
  });

  const data = query.data;
  const members = data?.items ?? [];

  const filters = () => ({ search: debouncedSearch, status, plan, gender, includeDeleted });

  const exportAll = async (format: "csv" | "excel" | "pdf") => {
    setExporting(true);
    try {
      const result = await api<MembersResponse>("getMembers", { ...filters(), page: 1, pageSize: 5000 });
      const columns = [
        { key: "memberId", label: "Member ID" },
        { key: "fullName", label: "Full name" },
        { key: "gender", label: "Gender" },
        { key: "phone", label: "Phone" },
        { key: "plan", label: "Plan" },
        { key: "start", label: "Start" },
        { key: "expiry", label: "Expiry" },
        { key: "status", label: "Status" },
        { key: "joiningDate", label: "Joined" },
      ];
      const rows = result.items.map((member) => ({
        memberId: member.memberId,
        fullName: member.fullName,
        gender: member.gender,
        phone: member.phone,
        plan: member.currentPlan || "",
        start: member.membershipStart || "",
        expiry: member.expiryDate || "",
        status: member.status,
        joiningDate: member.joiningDate || "",
      }));
      if (format === "csv") exportCsv("new-warriors-members", columns, rows);
      if (format === "excel") exportExcel("new-warriors-members", columns, rows, "Members");
      if (format === "pdf") {
        exportPdf(columns, rows, {
          title: "Member list",
          subtitle: `${result.items.length} members · Generated ${formatDate(new Date())}`,
          summary: [
            { label: "Total", value: result.summary.total },
            { label: "Active", value: result.summary.active },
            { label: "Expiring soon", value: result.summary.expiringSoon },
          ],
        });
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api("deleteMember", { memberId: deleting.memberId });
      toast.success(`${deleting.fullName} was archived. History is preserved.`);
      setDeleting(null);
      await queryClient.invalidateQueries({ queryKey: ["members"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const restore = async (member: Member) => {
    try {
      await api("restoreMember", { memberId: member.memberId });
      toast.success(`${member.fullName} was restored.`);
      await queryClient.invalidateQueries({ queryKey: ["members"] });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Front desk"
        title="Members"
        description="Search the register, update contact details, and open a member's membership and billing history."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => void exportAll("csv")} loading={exporting}>
              CSV
            </Button>
            <Button variant="outline" size="sm" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={() => void exportAll("excel")} disabled={exporting}>
              Excel
            </Button>
            <Button variant="outline" size="sm" icon={<FileText className="h-4 w-4" />} onClick={() => void exportAll("pdf")} disabled={exporting}>
              PDF
            </Button>
            <Link to="/members/new">
              <Button size="sm" icon={<UserPlus className="h-4 w-4" />}>
                Add member
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total members" value={data?.summary.total ?? "—"} icon={<Users className="h-5 w-5" />} tone="volt" />
        <StatCard label="Active" value={data?.summary.active ?? "—"} tone="ok" />
        <StatCard label="Expiring soon" value={data?.summary.expiringSoon ?? "—"} tone="warn" />
        <StatCard label="Expired" value={data?.summary.expired ?? "—"} tone="danger" />
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search name, phone, member ID…" className="min-w-[220px] flex-1" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-auto min-w-[130px]" aria-label="Filter by status">
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <Select value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }} className="w-auto min-w-[130px]" aria-label="Filter by plan">
            <option value="">All plans</option>
            {(data?.plans || []).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <Select value={gender} onChange={(e) => { setGender(e.target.value); setPage(1); }} className="w-auto min-w-[120px]" aria-label="Filter by gender">
            <option value="">All genders</option>
            {["Male", "Female", "Other"].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void query.refetch()} loading={query.isFetching}>
            Refresh
          </Button>
          <label className="ml-auto flex items-center gap-2 text-xs text-mist">
            <input type="checkbox" checked={includeDeleted} onChange={(e) => { setIncludeDeleted(e.target.checked); setPage(1); }} className="h-4 w-4 accent-[#c8f24e]" />
            Include archived
          </label>
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Loading members…" />
        ) : query.isError ? (
          <div className="p-4">
            <ErrorBlock message="Members could not be loaded." onRetry={() => void query.refetch()} />
          </div>
        ) : members.length === 0 ? (
          <EmptyState
            title="No members match these filters"
            description="Try a different search, or add the first member for this gym."
            icon={<Users className="h-5 w-5" />}
            action={
              <Link to="/members/new">
                <Button size="sm" icon={<Plus className="h-4 w-4" />}>
                  Add member
                </Button>
              </Link>
            }
          />
        ) : (
          <>
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Member</th>
                    <th className={thClass}>Contact</th>
                    <th className={thClass}>Plan</th>
                    <th className={thClass}>Expiry</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Balance</th>
                    <th className={`${thClass} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => (
                    <tr key={member.memberId} className="group hover:bg-panel-3/40">
                      <td className={tdClass}>
                        <button type="button" onClick={() => navigate(`/members/${encodeURIComponent(member.memberId)}`)} className="flex items-center gap-2.5 text-left">
                          <span className="grid h-8 w-8 place-items-center rounded-full border border-line bg-forest/50 text-[10px] font-semibold text-volt">
                            {initials(member.fullName)}
                          </span>
                          <span>
                            <span className="block text-sm font-medium text-cream group-hover:text-volt">{member.fullName}</span>
                            <span className="block text-[11px] text-mist-dim">{member.memberId}{member.gender ? ` · ${member.gender}` : ""}</span>
                          </span>
                        </button>
                      </td>
                      <td className={tdClass}>
                        <p className="text-cream">{member.phone}</p>
                        {member.whatsappConsent ? <p className="text-[10px] text-ok">WhatsApp consent</p> : <p className="text-[10px] text-mist-dim">No WhatsApp consent</p>}
                      </td>
                      <td className={tdClass}>{member.currentPlan || "—"}</td>
                      <td className={tdClass}>
                        {member.expiryDate ? (
                          <>
                            <p className="text-cream">{formatDateShort(member.expiryDate)}</p>
                            <p className={`text-[11px] ${member.status === "Active" ? "text-mist-dim" : "text-danger"}`}>{daysLabel(member.daysToExpiry)}</p>
                          </>
                        ) : (
                          <span className="text-mist-dim">No membership</span>
                        )}
                      </td>
                      <td className={tdClass}>
                        <StatusBadge status={member.status} />
                      </td>
                      <td className={tdClass}>{typeof member.balance === "number" ? money(member.balance) : "—"}</td>
                      <td className={`${tdClass} text-right`}>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" title="Edit member" onClick={() => setEditing(member)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Renew membership" onClick={() => navigate(`/memberships/renew/${encodeURIComponent(member.memberId)}`)} disabled={!member.membershipId}>
                            <RefreshCw className="h-3.5 w-3.5" />
                          </Button>
                          {member.deletedAt ? (
                            <Button variant="ghost" size="icon" title="Restore member" onClick={() => void restore(member)}>
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          ) : (
                            <Button variant="ghost" size="icon" title="Archive member" onClick={() => setDeleting(member)}>
                              <Trash2 className="h-3.5 w-3.5 text-danger" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            {data ? (
              <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} pageSize={data.pagination.pageSize} onPageChange={setPage} />
            ) : null}
          </>
        )}
      </Card>

      <MemberFormModal open={Boolean(editing)} onClose={() => setEditing(null)} member={editing} onSaved={() => void queryClient.invalidateQueries({ queryKey: ["members"] })} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        loading={busy}
        title="Archive this member?"
        confirmLabel="Archive member"
        message={
          <>
            <strong className="text-cream">{deleting?.fullName}</strong> will be hidden from the active register. Their memberships, invoices and
            payments are kept intact and can be restored later.
          </>
        }
      />
    </div>
  );
}
