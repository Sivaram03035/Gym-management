import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BadgeIndianRupee,
  BellRing,
  CalendarClock,
  CircleDollarSign,
  Plus,
  ReceiptText,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { api } from "@/lib/api";
import type { DashboardData } from "@/lib/types";
import { Card, CardHeader, ErrorBlock, PageHeader, StatCard, StatusBadge, Button, LoadingBlock, TableScroll, tdClass, thClass, tableClass } from "@/components/ui";
import { compactMoney, daysLabel, formatDate, formatDateShort, money } from "@/lib/utils";

const CHART_COLORS = ["#c8f24e", "#55e39a", "#7cc4ff", "#ffc46b", "#ff6b6b", "#a4ce2f"];

export default function Dashboard() {
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<DashboardData>("getDashboard"),
    refetchInterval: 120_000,
  });

  if (query.isLoading) return <LoadingBlock label="Building today's dashboard…" />;
  if (query.isError || !query.data) {
    return <ErrorBlock message="The dashboard could not be loaded. Check the API connection and try again." onRetry={() => void query.refetch()} />;
  }

  const data = query.data;
  const m = data.metrics;

  return (
    <div className="animate-in-up space-y-6">
      <PageHeader
        eyebrow={formatDate(new Date())}
        title="Gym overview"
        description={`${data.business.name} · ${data.business.address || "Front desk"} · ${data.business.timezone}`}
        actions={
          <>
            <Link to="/members/new">
              <Button size="sm" icon={<UserPlus className="h-4 w-4" />}>
                Add member
              </Button>
            </Link>
            <Link to="/invoices">
              <Button size="sm" variant="outline" icon={<Plus className="h-4 w-4" />}>
                New invoice
              </Button>
            </Link>
          </>
        }
      />

      {data.alerts.length > 0 ? (
        <div className="grid gap-2">
          {data.alerts.map((alert) => (
            <div
              key={alert.title}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-warn/25 bg-warn/5 px-4 py-3 text-xs text-warn"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="font-medium">{alert.title}:</span>
              <span className="text-mist">{alert.message}</span>
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Active members" value={m.activeMembers} hint={`${m.totalMembers} total · ${m.newThisMonth} joined this month`} icon={<Users className="h-5 w-5" />} tone="volt" />
        <StatCard label="Expiring soon" value={m.expiringSoon} hint={`Within ${data.expiringWindowDays} days`} icon={<CalendarClock className="h-5 w-5" />} tone={m.expiringSoon > 0 ? "warn" : "ok"} />
        <StatCard label="Collected today" value={money(m.todayCollected)} hint={`${m.todayPayments} payment(s)`} icon={<BadgeIndianRupee className="h-5 w-5" />} tone="ok" />
        <StatCard label="Outstanding" value={money(m.outstanding)} hint={`${m.outstandingInvoices} invoice(s) unpaid`} icon={<CircleDollarSign className="h-5 w-5" />} tone={m.outstanding > 0 ? "warn" : "ok"} />
        <StatCard label="This month collected" value={money(m.monthCollected)} hint={`Billed ${compactMoney(m.monthBilled)}`} icon={<TrendingUp className="h-5 w-5" />} tone="volt" />
        <StatCard label="This month expenses" value={money(m.monthExpenses)} hint={`Net ${compactMoney(m.monthNet)}`} icon={<Wallet className="h-5 w-5" />} tone="info" />
        <StatCard label="Total collected" value={money(m.totalCollected)} hint={`Billed ${compactMoney(m.totalBilled)}`} icon={<ReceiptText className="h-5 w-5" />} tone="ok" />
        <StatCard label="Reminders this month" value={`${m.reminderSentThisMonth} sent`} hint={`${m.reminderOpenedThisMonth} opened manually`} icon={<BellRing className="h-5 w-5" />} tone="info" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Money in, money out"
            description="Billed, collected and expenses over the last 12 months."
            action={
              <div className="flex items-center gap-3 text-[11px] text-mist">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-volt" /> Collected</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-info" /> Billed</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-danger" /> Expenses</span>
              </div>
            }
          />
          <div className="h-72 px-2 py-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.financial} margin={{ top: 6, right: 14, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="collectedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c8f24e" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#c8f24e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="billedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7cc4ff" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#7cc4ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1a2722" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#6f8179", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#6f8179", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(value) => compactMoney(value)} width={58} />
                <Tooltip
                  contentStyle={{ background: "#0e1613", border: "1px solid #22312b", borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: "#f2f6ec" }}
                  formatter={(value) => money(Number(value))}
                />
                <Area type="monotone" dataKey="collected" stroke="#c8f24e" strokeWidth={2} fill="url(#collectedFill)" />
                <Area type="monotone" dataKey="billed" stroke="#7cc4ff" strokeWidth={1.5} fill="url(#billedFill)" />
                <Area type="monotone" dataKey="expenses" stroke="#ff6b6b" strokeWidth={1.5} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Plan mix" description="Memberships by plan (not cancelled)." />
          <div className="h-56">
            {data.charts.planDistribution.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.charts.planDistribution} dataKey="value" nameKey="name" innerRadius={46} outerRadius={76} paddingAngle={3} stroke="#0e1613">
                    {data.charts.planDistribution.map((entry, index) => (
                      <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#0e1613", border: "1px solid #22312b", borderRadius: 12, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11, color: "#9fb0a8" }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="px-5 py-12 text-center text-xs text-mist">No memberships yet.</p>
            )}
          </div>
          <div className="border-t border-line-soft px-5 py-3">
            <p className="text-[11px] uppercase tracking-wider text-mist-dim">Payments this month</p>
            <div className="mt-2 space-y-1.5">
              {data.charts.paymentMethods.length ? (
                data.charts.paymentMethods.map((method, index) => {
                  const total = data.charts.paymentMethods.reduce((sum, item) => sum + item.value, 0) || 1;
                  return (
                    <div key={method.name} className="flex items-center gap-2 text-xs">
                      <span className="w-20 shrink-0 text-mist">{method.name}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-panel-3">
                        <div className="h-full rounded-full" style={{ width: `${Math.round((method.value / total) * 100)}%`, background: CHART_COLORS[index % CHART_COLORS.length] }} />
                      </div>
                      <span className="w-16 text-right text-cream">{compactMoney(method.value)}</span>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-mist">No payments recorded this month.</p>
              )}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Upcoming expiries"
            description={`Active memberships ending within ${data.expiringWindowDays} days.`}
            action={
              <Link to="/memberships" className="text-xs text-volt hover:underline">
                View memberships
              </Link>
            }
          />
          {data.upcomingExpiries.length ? (
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Member</th>
                    <th className={thClass}>Plan</th>
                    <th className={thClass}>Expiry</th>
                    <th className={thClass}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.upcomingExpiries.map((row) => (
                    <tr key={row.memberId}>
                      <td className={tdClass}>
                        <Link to={`/members/${encodeURIComponent(row.memberId)}`} className="font-medium text-cream hover:text-volt">
                          {row.fullName}
                        </Link>
                        <p className="text-[11px] text-mist-dim">{row.memberId} · {row.phone}</p>
                      </td>
                      <td className={tdClass}>{row.plan || "—"}</td>
                      <td className={tdClass}>
                        <span className="text-cream">{formatDateShort(row.expiryDate)}</span>
                        <p className={`text-[11px] ${row.daysLeft <= 2 ? "text-warn" : "text-mist-dim"}`}>{daysLabel(row.daysLeft)}</p>
                      </td>
                      <td className={tdClass}>
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <p className="px-5 py-10 text-center text-xs text-mist">No memberships are expiring in this window.</p>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Outstanding invoices"
            description="Largest balances first."
            action={
              <Link to="/invoices" className="text-xs text-volt hover:underline">
                Open invoices
              </Link>
            }
          />
          {data.outstandingInvoices.length ? (
            <ul className="divide-y divide-line-soft">
              {data.outstandingInvoices.map((invoice) => (
                <li key={invoice.invoiceNumber} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link to={`/invoices/${encodeURIComponent(invoice.invoiceNumber)}`} className="text-sm font-medium text-cream hover:text-volt">
                      {invoice.memberName || invoice.memberId}
                    </Link>
                    <p className="text-[11px] text-mist-dim">{invoice.invoiceNumber} · {formatDate(invoice.invoiceDate)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-warn">{money(invoice.balance)}</p>
                    <p className="text-[11px] text-mist-dim">of {money(invoice.total)}</p>
                  </div>
                  <StatusBadge status={invoice.paymentStatus} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-xs text-mist">Every invoice is fully paid. Nice.</p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Recent payments" description="Latest money received at the front desk." action={<Link to="/payments" className="text-xs text-volt hover:underline">All payments</Link>} />
          {data.recentPayments.length ? (
            <TableScroll>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Member</th>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Method</th>
                    <th className={thClass}>Date</th>
                    <th className={thClass}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentPayments.map((payment) => (
                    <tr key={payment.paymentId}>
                      <td className={tdClass}>
                        <Link to={`/members/${encodeURIComponent(payment.memberId)}`} className="text-cream hover:text-volt">
                          {payment.memberName || payment.memberId}
                        </Link>
                      </td>
                      <td className={tdClass}>{payment.invoiceNumber}</td>
                      <td className={tdClass}>{payment.method}</td>
                      <td className={tdClass}>{formatDateShort(payment.paymentDate)}</td>
                      <td className={`${tdClass} font-medium text-ok`}>{money(payment.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <p className="px-5 py-10 text-center text-xs text-mist">No payments recorded yet.</p>
          )}
        </Card>

        <Card>
          <CardHeader title="Member growth" description="New members by joining month." />
          <div className="h-56 px-2 py-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.members} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#1a2722" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#6f8179", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#6f8179", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "#0e1613", border: "1px solid #22312b", borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="value" name="Members" fill="#55e39a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-line-soft p-4 text-xs">
            <div className="rounded-lg border border-line bg-ink-soft p-2.5">
              <p className="text-mist-dim">Expired</p>
              <p className="font-semibold text-cream">{m.expiredMembers}</p>
            </div>
            <div className="rounded-lg border border-line bg-ink-soft p-2.5">
              <p className="text-mist-dim">Inactive</p>
              <p className="font-semibold text-cream">{m.inactiveMembers}</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: "/members/new", label: "Add a member", hint: "Details + first membership", icon: UserPlus },
          { to: "/memberships", label: "Renew a membership", hint: "Keep history, new period", icon: CalendarClock },
          { to: "/whatsapp", label: "WhatsApp reminders", hint: "Expiry and payment follow-ups", icon: BellRing },
          { to: "/reports", label: "Reports & exports", hint: "CSV, Excel, PDF, print", icon: ArrowUpRight },
        ].map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="group rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-volt/40"
          >
            <item.icon className="h-4 w-4 text-volt" />
            <p className="mt-2 text-sm font-medium text-cream group-hover:text-volt">{item.label}</p>
            <p className="text-[11px] text-mist">{item.hint}</p>
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-panel px-4 py-3 text-[11px] text-mist-dim">
        <span className="flex items-center gap-1.5"><ArrowUpRight className="h-3.5 w-3.5 text-ok" /> Collected {money(m.monthCollected)} this month</span>
        <span className="flex items-center gap-1.5"><ArrowDownRight className="h-3.5 w-3.5 text-danger" /> Spent {money(m.monthExpenses)} this month</span>
        <span className="ml-auto">Dashboard generated {formatDate(data.generatedAt)} · {data.business.currency}</span>
      </div>
    </div>
  );
}
