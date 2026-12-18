import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BadgeIndianRupee,
  BarChart3,
  BellRing,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  Dumbbell,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Avatar, Button, Modal } from "@/components/ui";
import { PasswordChangeForm } from "@/components/PasswordChange";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  permission?: string;
  superOnly?: boolean;
  end?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/reports", label: "Reports", icon: BarChart3, permission: "reports" },
    ],
  },
  {
    label: "Front desk",
    items: [
      { to: "/members", label: "Members", icon: Users, permission: "members" },
      { to: "/memberships", label: "Memberships", icon: CalendarClock, permission: "memberships" },
      { to: "/invoices", label: "Invoices", icon: FileText, permission: "invoices" },
      { to: "/payments", label: "Payments", icon: BadgeIndianRupee, permission: "payments" },
    ],
  },
  {
    label: "Operations",
    items: [
      { to: "/expenses", label: "Expenses", icon: Wallet, permission: "expenses" },
      { to: "/whatsapp", label: "WhatsApp Reminders", icon: BellRing, permission: "reminders" },
      { to: "/reminder-logs", label: "Reminder Logs", icon: History, permission: "reminders" },
    ],
  },
  {
    label: "Administration",
    items: [
      { to: "/plans", label: "Plans", icon: Dumbbell, superOnly: true },
      { to: "/admins", label: "Admin Management", icon: ShieldCheck, superOnly: true },
      { to: "/audit-logs", label: "Audit Logs", icon: ClipboardList, superOnly: true },
      { to: "/settings", label: "Settings", icon: Settings, superOnly: true },
    ],
  },
];

function useNavGroups() {
  const { hasPermission, isSuperAdmin } = useAuth();
  return useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (item.superOnly) return isSuperAdmin;
          if (item.permission) return hasPermission(item.permission);
          return true;
        }),
      })).filter((group) => group.items.length > 0),
    [hasPermission, isSuperAdmin]
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-3">
      <img
        src="/logo.jpeg"
        alt="New Warriors Gym & Fitness Zone"
        className="h-10 w-10 rounded-xl border border-line object-cover"
      />
      {!compact ? (
        <div className="leading-tight">
          <p className="font-display text-[13px] font-bold uppercase tracking-[0.14em] text-volt">New Warriors</p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-mist-dim">Gym &amp; Fitness Zone</p>
        </div>
      ) : null}
    </Link>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const groups = useNavGroups();
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-mist-dim">{group.label}</p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                      isActive
                        ? "border border-volt/15 bg-volt/10 text-volt"
                        : "border border-transparent text-mist hover:bg-panel-3/70 hover:text-cream"
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function SidebarFooter() {
  return (
    <div className="border-t border-line-soft px-4 py-4">
      <div className="rounded-xl border border-line bg-ink-soft p-3">
        <div className="flex items-center gap-2 text-[11px] font-medium text-mist">
          <span className="h-1.5 w-1.5 rounded-full bg-ok" />
          Google Sheets database
        </div>
        <p className="mt-1 text-[10px] leading-relaxed text-mist-dim">
          Every change is saved to the gym workbook by the Apps Script backend.
        </p>
      </div>
    </div>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const activeLabel = useMemo(() => {
    const all = NAV_GROUPS.flatMap((group) => group.items);
    const path = location.pathname;
    const exact = all.find((item) => (item.end ? item.to === path : path === item.to));
    if (exact) return exact.label;
    const nested = all
      .filter((item) => item.to !== "/" && path.startsWith(`${item.to}/`))
      .sort((a, b) => b.to.length - a.to.length)[0];
    return nested?.label || "Dashboard";
  }, [location.pathname]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-ink/85 backdrop-blur-xl no-print">
        <div className="flex h-16 items-center gap-3 px-4 lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-mist-dim">New Warriors Gym</p>
            <p className="truncate text-sm font-semibold text-cream">{activeLabel}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[11px] text-mist sm:block">
              {new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "2-digit", month: "short" }).format(new Date())}
            </span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-xl border border-line bg-panel px-2 py-1.5 text-left hover:border-line/80"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Avatar name={user?.fullName || "?"} className="h-8 w-8" />
                <span className="hidden leading-tight sm:block">
                  <span className="block text-xs font-medium text-cream">{user?.fullName}</span>
                  <span className="block text-[10px] text-mist-dim">{user?.role}</span>
                </span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-mist-dim sm:block" />
              </button>
              {menuOpen ? (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 z-40 mt-2 w-60 rounded-xl border border-line bg-panel p-1.5 shadow-2xl">
                    <div className="border-b border-line-soft px-2.5 py-2">
                      <p className="text-sm font-medium text-cream">{user?.fullName}</p>
                      <p className="truncate text-[11px] text-mist">{user?.email}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-wider text-volt">{user?.role}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setPasswordOpen(true);
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-mist hover:bg-panel-3 hover:text-cream"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Change password
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        await logout();
                        navigate("/login", { replace: true });
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-danger hover:bg-danger/10"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign out
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <Modal open={passwordOpen} onClose={() => setPasswordOpen(false)} title="Change password" size="sm">
        <PasswordChangeForm onDone={() => setPasswordOpen(false)} />
      </Modal>
    </>
  );
}

function ForcedPasswordModal() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <Modal
      open={Boolean(user?.mustChangePassword)}
      onClose={() => undefined}
      title="Set a permanent password"
      description="For security, temporary passwords must be changed before using the system."
      size="sm"
      footer={
        <Button
          variant="ghost"
          onClick={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
        >
          Sign out instead
        </Button>
      }
    >
      <PasswordChangeForm />
    </Modal>
  );
}

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-ink bg-glow">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-ink-soft/95 backdrop-blur-xl lg:flex">
        <div className="flex h-16 items-center border-b border-line-soft px-4">
          <Brand />
        </div>
        <SidebarNav />
        <SidebarFooter />
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="animate-fade absolute inset-y-0 left-0 flex w-72 flex-col border-r border-line bg-ink-soft">
            <div className="flex h-16 items-center justify-between border-b border-line-soft px-4">
              <Brand />
              <Button variant="ghost" size="icon" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <SidebarNav onNavigate={() => setDrawerOpen(false)} />
            <SidebarFooter />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <Topbar onMenu={() => setDrawerOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
        <footer className="mx-auto w-full max-w-[1440px] px-4 pb-6 text-[11px] text-mist-dim lg:px-8 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-4">
            <span>New Warriors Gym &amp; Fitness Zone · Devathanappatti</span>
            <span className="inline-flex items-center gap-1.5">
              <ReceiptText className="h-3 w-3" /> Gym management · v1.0
            </span>
          </div>
        </footer>
      </div>

      <ForcedPasswordModal />
    </div>
  );
}
