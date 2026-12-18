import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui";

export function SplashScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-ink bg-glow">
      <div className="flex flex-col items-center gap-4">
        <img src="/logo.jpeg" alt="New Warriors Gym" className="h-16 w-16 rounded-2xl border border-line object-cover" />
        <div className="text-center">
          <p className="font-display text-sm font-bold uppercase tracking-[0.2em] text-volt">New Warriors</p>
          <p className="mt-1 text-xs text-mist">Checking your session…</p>
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <SplashScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function PermissionGate({
  permission,
  superOnly,
  children,
}: {
  permission?: string;
  superOnly?: boolean;
  children: ReactNode;
}) {
  const { hasPermission, isSuperAdmin } = useAuth();
  const allowed = superOnly ? isSuperAdmin : permission ? hasPermission(permission) : true;
  if (allowed) return <>{children}</>;
  return (
    <Card className="mx-auto max-w-lg p-8 text-center">
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-warn/30 bg-warn/10 text-warn">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="mt-4 font-display text-xl font-semibold text-cream">Access not granted</h1>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-mist">
        Your admin account does not have access to this module. Ask a Super Admin to update your permissions.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex h-11 items-center justify-center rounded-xl border border-line px-5 text-sm text-cream transition-colors hover:border-volt/50 hover:text-volt"
      >
        Back to dashboard
      </Link>
    </Card>
  );
}
