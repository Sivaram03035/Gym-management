export type Role = "Super Admin" | "Admin";

export interface AuthUser {
  id: string;
  adminId: string;
  fullName: string;
  email: string;
  role: Role;
  status: string;
  permissions: string[];
  mustChangePassword: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface Plan {
  id: string;
  name: string;
  durationDays: number;
  price: number;
  active: boolean;
  description: string;
  usageCount?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Member {
  id?: string;
  memberId: string;
  fullName: string;
  gender: string;
  phone: string;
  whatsappNumber?: string;
  address?: string;
  dateOfBirth?: string;
  joiningDate?: string;
  currentPlan?: string;
  membershipStart?: string;
  expiryDate?: string;
  status: string;
  emergencyContact?: string;
  profileImageUrl?: string;
  notes?: string;
  whatsappConsent?: boolean;
  consentDate?: string;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string;
  daysToExpiry?: number | null;
  balance?: number;
  planPrice?: number;
  membershipId?: string;
}

export interface Membership {
  id?: string;
  membershipId: string;
  memberId: string;
  memberName?: string;
  plan: string;
  type: string;
  durationDays: number;
  startDate: string;
  endDate: string;
  planPrice: number;
  discount: number;
  netAmount: number;
  status: string;
  previousMembershipId?: string;
  notes?: string;
  invoiceNumber?: string;
  invoiceBalance?: number | null;
  daysRemaining?: number | null;
  createdAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
}

export interface Payment {
  id?: string;
  paymentId: string;
  invoiceNumber: string;
  memberId?: string;
  memberName?: string;
  paymentDate: string;
  amount: number;
  method: string;
  reference?: string;
  receivedBy?: string;
  notes?: string;
  createdAt?: string;
}

export interface Invoice {
  id?: string;
  invoiceNumber: string;
  invoiceDate: string;
  memberId: string;
  memberName?: string;
  membershipId?: string;
  plan?: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paidAmount: number;
  balance: number;
  paymentStatus: string;
  notes?: string;
  createdAt?: string;
  payments?: Payment[];
  membership?: Membership | null;
}

export interface Expense {
  id?: string;
  expenseId: string;
  date: string;
  category: string;
  amount: number;
  paymentMethod: string;
  description: string;
  recordedBy?: string;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string;
}

export interface ReminderCandidate {
  type: "Expiry" | "Payment";
  memberId: string;
  memberName: string;
  phone: string;
  consent: boolean;
  expiryDate: string;
  daysLeft: number | null;
  offset: number | null;
  plan: string;
  balance: number | null;
  invoiceNumber: string;
  dedupeKey: string;
  message: string;
  alreadyContacted?: boolean;
  lastStatus?: string;
  lastSentAt?: string;
  logId?: string;
  waLink: string;
  autoAllowed?: boolean;
  manualAllowed?: boolean;
}

export interface ReminderLog {
  id: string;
  memberId: string;
  memberName: string;
  phone: string;
  phoneDisplay?: string;
  expiryDate?: string;
  reminderType: string;
  mode: string;
  message?: string;
  status: string;
  sentAt?: string;
  consent: boolean;
  error?: string;
  providerMessageId?: string;
  attemptCount?: number;
  lastAttemptAt?: string;
  createdAt?: string;
  confirmedBy?: string;
}

export interface AdminRecord extends AuthUser {
  failedAttempts?: number;
  lockedUntil?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  adminId: string;
  adminName: string;
  action: string;
  module: string;
  recordId: string;
  previousValue?: string;
  newValue?: string;
  result: string;
  details?: string;
}

export interface SettingDef {
  key: string;
  value: string;
  label: string;
  group: string;
  type: string;
  public?: boolean;
  system?: boolean;
  required?: boolean;
  options?: string[];
  min?: number;
  max?: number;
  maxLength?: number;
}

export interface BusinessInfo {
  name: string;
  address: string;
  phone: string;
  currency: string;
  currencySymbol: string;
  timezone: string;
  whatsappMode: string;
  logoUrl: string;
}

export interface DashboardData {
  generatedAt: string;
  business: BusinessInfo;
  metrics: Record<string, number>;
  charts: {
    financial: Array<{ key: string; label: string; billed: number; collected: number; expenses: number; net: number }>;
    members: Array<{ key: string; label: string; value: number }>;
    planDistribution: Array<{ name: string; value: number }>;
    paymentMethods: Array<{ name: string; value: number }>;
  };
  upcomingExpiries: Array<{
    memberId: string;
    fullName: string;
    phone: string;
    plan: string;
    expiryDate: string;
    daysLeft: number;
    status: string;
  }>;
  recentPayments: Array<{
    paymentId: string;
    invoiceNumber: string;
    memberId: string;
    memberName: string;
    amount: number;
    method: string;
    paymentDate: string;
  }>;
  outstandingInvoices: Array<{
    invoiceNumber: string;
    memberId: string;
    memberName: string;
    total: number;
    balance: number;
    paymentStatus: string;
    invoiceDate: string;
  }>;
  reminderStatus: Array<{ name: string; value: number }>;
  alerts: Array<{ level: string; title: string; message: string; action: string }>;
  expiringWindowDays: number;
}

export interface ReportResult {
  report: string;
  title: string;
  range: { from: string; to: string };
  currencySymbol: string;
  generatedAt: string;
  summary: Array<{ label: string; value: string | number }>;
  columns: Array<{ key: string; label: string }>;
  rows: Array<Record<string, string | number>>;
  charts: Record<string, unknown>;
  recentPayments?: Array<Record<string, string | number>>;
}

export interface MemberProfile {
  member: Member;
  memberships: Membership[];
  invoices: Invoice[];
  payments: Payment[];
  reminders: ReminderLog[];
  stats?: Record<string, number>;
  totals: { billed: number; paid: number; outstanding: number };
}

export interface WhatsAppStatus {
  configured: boolean;
  tokenConfigured: boolean;
  mode: string;
  phoneNumberId: string;
  apiVersion: string;
  templates: { expiry: string; payment: string; language: string };
  requireConsent: boolean;
  retryLimit: number;
  dailyLimit: number;
  lastRunAt: string;
  lastResult: string;
  month: { opened: number; sent: number; delivered: number; failed: number };
  instructions?: string;
}
