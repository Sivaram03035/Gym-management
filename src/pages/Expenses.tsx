import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Pencil, Plus, Receipt, RefreshCw, Trash2, TrendingDown } from "lucide-react";
import { api, ApiError, errorMessage } from "@/lib/api";
import type { Expense, Paginated } from "@/lib/types";
import {
  Button,
  Card,
  ConfirmDialog,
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
  TableScroll,
  Textarea,
  tdClass,
  thClass,
  tableClass,
  useToast,
} from "@/components/ui";
import { PAYMENT_METHODS } from "@/components/forms";
import { useDebouncedValue } from "@/lib/hooks";
import { exportCsv } from "@/lib/export";
import { formatDate, money, todayIso } from "@/lib/utils";

const CATEGORIES = ["Electricity", "Rent", "Equipment", "Maintenance", "Staff Salary", "Cleaning", "Water", "Other"];

interface ExpensesResponse extends Paginated<Expense> {
  summary: { count: number; total: number; thisMonth: number; cash: number; digital: number };
  categories: string[];
  methods: string[];
  byCategory: Array<{ category: string; amount: number }>;
  monthly: Array<{ key: string; label: string; value: number }>;
}

export default function Expenses() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [category, setCategory] = useState("");
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = useQuery({
    queryKey: ["expenses", { debouncedSearch, category, method, from, to, page }],
    queryFn: () => api<ExpensesResponse>("getExpenses", { search: debouncedSearch, category, method, from, to, page, pageSize: 25 }),
    placeholderData: (previous) => previous,
  });

  const data = query.data;
  const rows = data?.items ?? [];

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["expenses"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["reports"] }),
    ]);
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api("deleteExpense", { expenseId: deleting.expenseId });
      toast.success(`${deleting.expenseId} was removed. The row is kept for audit.`);
      setDeleting(null);
      await invalidate();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const exportList = async () => {
    setExporting(true);
    try {
      const result = await api<ExpensesResponse>("getExpenses", {
        search: debouncedSearch,
        category,
        method,
        from,
        to,
        page: 1,
        pageSize: 5000,
      });
      exportCsv(
        "new-warriors-expenses",
        [
          { key: "expenseId", label: "Expense ID" },
          { key: "date", label: "Date" },
          { key: "category", label: "Category" },
          { key: "description", label: "Description" },
          { key: "paymentMethod", label: "Method" },
          { key: "amount", label: "Amount" },
          { key: "recordedBy", label: "Recorded by" },
        ],
        result.items as unknown as Array<Record<string, string | number>>
      );
      toast.success(`${result.items.length} expenses exported.`);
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
        title="Expenses"
        description="Track gym running costs so reports show a real net position, not only collections."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => void exportList()} loading={exporting}>
              CSV
            </Button>
            <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
              Add expense
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total expenses" value={money(data?.summary.total ?? 0)} hint={`${data?.summary.count ?? 0} records`} icon={<TrendingDown className="h-5 w-5" />} tone="warn" />
        <StatCard label="This month" value={money(data?.summary.thisMonth ?? 0)} tone="info" />
        <StatCard label="Cash" value={money(data?.summary.cash ?? 0)} icon={<Receipt className="h-5 w-5" />} tone="volt" />
        <StatCard label="Digital" value={money(data?.summary.digital ?? 0)} tone="neutral" />
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search expense, category, description…" className="min-w-[230px] flex-1" />
          <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="w-auto" aria-label="Category">
            <option value="">All categories</option>
            {(data?.categories || CATEGORIES).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Select value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} className="w-auto" aria-label="Method">
            <option value="">All methods</option>
            {(data?.methods || PAYMENT_METHODS).map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Field label="From"><Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-9" /></Field>
          <Field label="To"><Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="h-9" /></Field>
          <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void query.refetch()} loading={query.isFetching}>Refresh</Button>
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Loading expenses…" />
        ) : query.isError ? (
          <div className="p-4"><ErrorBlock message="Expenses could not be loaded." onRetry={() => void query.refetch()} /></div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No expenses match these filters"
            description="Record rent, electricity, salaries and equipment costs to keep net reports accurate."
            icon={<Receipt className="h-5 w-5" />}
            action={<Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>Add expense</Button>}
          />
        ) : (
          <>
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Expense</th>
                    <th className={thClass}>Date</th>
                    <th className={thClass}>Category</th>
                    <th className={thClass}>Description</th>
                    <th className={thClass}>Method</th>
                    <th className={thClass}>Recorded by</th>
                    <th className={`${thClass} text-right`}>Amount</th>
                    <th className={`${thClass} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((expense) => (
                    <tr key={expense.expenseId} className="hover:bg-panel-3/40">
                      <td className={tdClass}>{expense.expenseId}</td>
                      <td className={tdClass}>{formatDate(expense.date)}</td>
                      <td className={tdClass}>{expense.category}</td>
                      <td className={`${tdClass} max-w-[280px]`}><span className="line-clamp-2 text-cream">{expense.description}</span></td>
                      <td className={tdClass}>{expense.paymentMethod}</td>
                      <td className={tdClass}>{expense.recordedBy || "—"}</td>
                      <td className={`${tdClass} text-right font-medium text-warn`}>{money(expense.amount)}</td>
                      <td className={`${tdClass} text-right`}>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" title="Edit expense" onClick={() => setEditing(expense)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Remove expense" onClick={() => setDeleting(expense)}>
                            <Trash2 className="h-3.5 w-3.5 text-danger" />
                          </Button>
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

      <ExpenseModal
        open={creating || Boolean(editing)}
        expense={editing}
        onClose={() => { setCreating(false); setEditing(null); }}
        onSaved={() => { setCreating(false); setEditing(null); void invalidate(); }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        loading={busy}
        title="Remove this expense?"
        confirmLabel="Remove expense"
        message={
          <>
            <strong className="text-cream">{deleting?.expenseId}</strong> ({deleting ? money(deleting.amount) : ""}) will be excluded from reports. The row is kept for audit and can be recovered by a Super Admin.
          </>
        }
      />
    </div>
  );
}

function ExpenseModal({
  open,
  expense,
  onClose,
  onSaved,
}: {
  open: boolean;
  expense: Expense | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const editing = Boolean(expense);
  const [form, setForm] = useState(() => blankExpense(expense));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(blankExpense(expense));
      setError("");
    }
  }, [open, expense]);

  const set = (key: keyof ReturnType<typeof blankExpense>, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!form.description.trim()) {
      setError("Describe the expense so the record is auditable.");
      return;
    }
    if (!Number(form.amount) || Number(form.amount) <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    setSaving(true);
    try {
      if (editing && expense) {
        await api("updateExpense", {
          expenseId: expense.expenseId,
          date: form.date,
          category: form.category,
          amount: Number(form.amount),
          method: form.method,
          description: form.description.trim(),
        });
        toast.success(`${expense.expenseId} was updated.`);
      } else {
        await api("createExpense", {
          date: form.date,
          category: form.category,
          amount: Number(form.amount),
          method: form.method,
          description: form.description.trim(),
        });
        toast.success("Expense recorded.");
      }
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.details && typeof err.details.field === "string") {
        setError(err.message);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${expense?.expenseId}` : "Add expense"}
      description="Expenses are part of the profit calculation and are logged in the audit trail."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button form="expense-form" type="submit" loading={saving}>{editing ? "Save expense" : "Add expense"}</Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" required>
            <Input type="date" value={form.date} max={todayIso()} onChange={(e) => set("date", e.target.value)} required />
          </Field>
          <Field label="Category" required>
            <Select value={form.category} onChange={(e) => set("category", e.target.value)} required>
              {CATEGORIES.map((value) => <option key={value} value={value}>{value}</option>)}
            </Select>
          </Field>
          <Field label="Amount" required>
            <Input type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => set("amount", e.target.value)} required />
          </Field>
          <Field label="Paid by" required>
            <Select value={form.method} onChange={(e) => set("method", e.target.value)} required>
              {PAYMENT_METHODS.map((value) => <option key={value} value={value}>{value}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Description" required hint="What was bought or paid for, and to whom.">
          <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} required />
        </Field>
        {error ? <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">{error}</p> : null}
      </form>
    </Modal>
  );
}

function blankExpense(expense: Expense | null) {
  return {
    date: expense?.date || todayIso(),
    category: expense?.category || "Other",
    amount: expense ? String(expense.amount) : "",
    method: expense?.paymentMethod || "Cash",
    description: expense?.description || "",
  };
}
