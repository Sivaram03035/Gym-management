import { Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout";
import { PermissionGate, ProtectedRoute } from "@/components/guards";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Members from "@/pages/Members";
import AddMember from "@/pages/AddMember";
import MemberProfile from "@/pages/MemberProfile";
import Plans from "@/pages/Plans";
import Memberships from "@/pages/Memberships";
import RenewMembership from "@/pages/RenewMembership";
import Invoices from "@/pages/Invoices";
import InvoiceDetails from "@/pages/InvoiceDetails";
import Payments from "@/pages/Payments";
import Expenses from "@/pages/Expenses";
import Reports from "@/pages/Reports";
import WhatsAppReminders from "@/pages/WhatsAppReminders";
import ReminderLogs from "@/pages/ReminderLogs";
import AdminManagement from "@/pages/AdminManagement";
import AuditLogs from "@/pages/AuditLogs";
import SettingsPage from "@/pages/Settings";
import NotFound from "@/pages/NotFound";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route
            path="reports"
            element={
              <PermissionGate permission="reports">
                <Reports />
              </PermissionGate>
            }
          />
          <Route
            path="members"
            element={
              <PermissionGate permission="members">
                <Members />
              </PermissionGate>
            }
          />
          <Route
            path="members/new"
            element={
              <PermissionGate permission="members">
                <AddMember />
              </PermissionGate>
            }
          />
          <Route
            path="members/:memberId"
            element={
              <PermissionGate permission="members">
                <MemberProfile />
              </PermissionGate>
            }
          />
          <Route
            path="memberships"
            element={
              <PermissionGate permission="memberships">
                <Memberships />
              </PermissionGate>
            }
          />
          <Route
            path="memberships/renew/:memberId"
            element={
              <PermissionGate permission="memberships">
                <RenewMembership />
              </PermissionGate>
            }
          />
          <Route
            path="invoices"
            element={
              <PermissionGate permission="invoices">
                <Invoices />
              </PermissionGate>
            }
          />
          <Route
            path="invoices/:invoiceNumber"
            element={
              <PermissionGate permission="invoices">
                <InvoiceDetails />
              </PermissionGate>
            }
          />
          <Route
            path="payments"
            element={
              <PermissionGate permission="payments">
                <Payments />
              </PermissionGate>
            }
          />
          <Route
            path="expenses"
            element={
              <PermissionGate permission="expenses">
                <Expenses />
              </PermissionGate>
            }
          />
          <Route
            path="whatsapp"
            element={
              <PermissionGate permission="reminders">
                <WhatsAppReminders />
              </PermissionGate>
            }
          />
          <Route
            path="reminder-logs"
            element={
              <PermissionGate permission="reminders">
                <ReminderLogs />
              </PermissionGate>
            }
          />
          <Route
            path="plans"
            element={
              <PermissionGate superOnly>
                <Plans />
              </PermissionGate>
            }
          />
          <Route
            path="admins"
            element={
              <PermissionGate superOnly>
                <AdminManagement />
              </PermissionGate>
            }
          />
          <Route
            path="audit-logs"
            element={
              <PermissionGate superOnly>
                <AuditLogs />
              </PermissionGate>
            }
          />
          <Route
            path="settings"
            element={
              <PermissionGate superOnly>
                <SettingsPage />
              </PermissionGate>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
