import type {
  AcademicResource,
  BookDonation,
  BookReservation,
  Grievance,
  GrievanceCategory,
  LostFoundItem,
  PredefinedSafetyScenario,
  ReportStatus,
  SafetyReport,
  SupportContact,
  SupportContactGroup,
  UserRole,
} from '../types/domain';

export interface VaultFilterCriteria {
  departmentId: string;
  academicYear: string;
  semester: string;
  subject: string;
  resourceType: string;
  searchQuery: string;
}

export function filterVaultResources(
  resources: AcademicResource[],
  criteria: VaultFilterCriteria,
  includePendingForUserId?: string | null,
  isAdmin = false
): AcademicResource[] {
  const q = criteria.searchQuery.trim().toLowerCase();

  return resources.filter((item) => {
    const visible =
      item.status === 'approved' ||
      isAdmin ||
      (includePendingForUserId != null && item.uploadedBy === includePendingForUserId);

    if (!visible || item.status === 'removed') return false;
    if (criteria.departmentId && item.departmentId !== criteria.departmentId) return false;
    if (criteria.academicYear && item.academicYear !== criteria.academicYear) return false;
    if (criteria.semester && item.semester !== criteria.semester) return false;
    if (criteria.subject && item.subject !== criteria.subject) return false;
    if (criteria.resourceType && item.resourceType !== criteria.resourceType) return false;

    if (q) {
      const haystack = [
        item.title,
        item.description,
        item.subject,
        item.departmentName,
        item.contributorName,
        item.resourceType,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function attemptAtomicBookReservation(
  donations: BookDonation[],
  reservations: BookReservation[],
  donationId: string,
  userId: string,
  userName: string
): {
  ok: true;
  donations: BookDonation[];
  reservations: BookReservation[];
  reservation: BookReservation;
} | {
  ok: false;
  error: string;
} {
  const target = donations.find((d) => d.id === donationId);
  if (!target) {
    return { ok: false, error: 'Book bank item could not be found.' };
  }
  if (target.status !== 'available') {
    return { ok: false, error: 'This item has already been reserved or collected.' };
  }
  if (target.donatedBy === userId) {
    return { ok: false, error: 'You cannot reserve your own contribution.' };
  }
  const existing = reservations.find(
    (r) => r.donationId === donationId && r.status === 'active'
  );
  if (existing) {
    return { ok: false, error: 'An active reservation already exists for this item.' };
  }

  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const code = `RAC-BK-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;

  const reservation: BookReservation = {
    id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    donationId: target.id,
    donationTitle: target.title,
    reservedBy: userId,
    reservedByName: userName,
    status: 'active',
    collectionCode: code,
    reservedAt: new Date().toISOString(),
    collectedAt: null,
  };

  return {
    ok: true,
    donations: donations.map((d) =>
      d.id === donationId ? { ...d, status: 'reserved' } : d
    ),
    reservations: [reservation, ...reservations],
    reservation,
  };
}

export function getUserActivitySummary(params: {
  userId: string;
  resources: AcademicResource[];
  donations: BookDonation[];
  reservations: BookReservation[];
  lostFoundItems: LostFoundItem[];
  grievances: Grievance[];
}) {
  const { userId, resources, donations, reservations, lostFoundItems, grievances } = params;
  return {
    myUploads: resources.filter((r) => r.uploadedBy === userId),
    myDonations: donations.filter((d) => d.donatedBy === userId),
    myReservations: reservations.filter((r) => r.reservedBy === userId),
    myLostFound: lostFoundItems.filter((item) => item.reportedBy === userId),
    // Anonymous grievances never have submittedBy set and never appear in user activity
    myConfidentialGrievances: grievances.filter(
      (g) => !g.isAnonymous && g.submittedBy === userId
    ),
  };
}

export function canAccessSafeCampusReports(roles: UserRole[]): boolean {
  return roles.includes('welfare_officer');
}

export function canAccessGeneralAdminPortal(roles: UserRole[]): boolean {
  return roles.includes('admin');
}

export function filterVisibleSafetyReports(
  reports: SafetyReport[],
  roles: UserRole[]
): SafetyReport[] {
  if (!canAccessSafeCampusReports(roles)) {
    return [];
  }
  return reports;
}

export type AdminSection = 'overview' | 'approvals' | 'reports' | 'management' | 'profile';

const ADMIN_SECTIONS: AdminSection[] = ['overview', 'approvals', 'reports', 'management', 'profile'];

export function resolveAdminSection(param?: string | null): AdminSection {
  if (!param) return 'overview';
  const normalized = param.toLowerCase().trim() as AdminSection;
  return ADMIN_SECTIONS.includes(normalized) ? normalized : 'overview';
}

export function getDefaultWorkspaceForRoles(roles: UserRole[]): '/' | '/admin' | '/welfare' {
  if (roles.includes('welfare_officer') && !roles.includes('admin')) {
    return '/welfare';
  }
  if (roles.includes('admin')) {
    return '/admin';
  }
  return '/';
}

export function canSignInToPortal(roles: UserRole[], portal: 'campus' | 'admin'): boolean {
  if (portal === 'admin') {
    return roles.includes('admin') || roles.includes('welfare_officer');
  }
  return roles.length > 0;
}

export function formatSupabaseSchemaOrRlsError(
  err: { code?: string; message?: string } | null | undefined,
  context: string
): string {
  const code = err?.code || '';
  const msg = err?.message || 'Unexpected database error.';
  if (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.toLowerCase().includes('does not exist') ||
    msg.toLowerCase().includes('schema cache')
  ) {
    return `System setup incomplete for ${context}. Please contact the college administrator.`;
  }
  if (
    code === '42501' ||
    msg.toLowerCase().includes('permission denied') ||
    msg.toLowerCase().includes('row-level security')
  ) {
    return `Permission check failed while loading ${context}. Please verify account permissions with the college administrator.`;
  }
  return `Unable to load ${context}: ${msg}`;
}

export const CONCERN_CATEGORIES: GrievanceCategory[] = [
  'Academic Support',
  'Campus Facilities',
  'Hygiene & Sanitation',
  'Library & Resources',
  'Accessibility',
  'Student Welfare',
  'Suggestions & Feedback',
  'Other',
];

export const RESPONSIBLE_OFFICES: string[] = [
  'Academic Affairs & Department Coordination',
  'Academic Library & Vault Desk',
  'Campus Facilities & Maintenance Office',
  'Campus Hygiene & Sanitation Desk',
  'Campus Accessibility & Inclusion Cell',
  'Student Welfare Office',
  'College Administrative Office',
];

export function getDefaultOfficeForConcernCategory(category: string): string {
  switch (category) {
    case 'Academic Support':
    case 'Academic resources':
      return 'Academic Affairs & Department Coordination';
    case 'Library & Resources':
      return 'Academic Library & Vault Desk';
    case 'Campus Facilities':
    case 'Infrastructure':
    case 'Classroom facilities':
    case 'Drinking water':
      return 'Campus Facilities & Maintenance Office';
    case 'Hygiene & Sanitation':
    case 'Hygiene':
    case 'Washrooms':
      return 'Campus Hygiene & Sanitation Desk';
    case 'Accessibility':
    case 'Campus accessibility':
      return 'Campus Accessibility & Inclusion Cell';
    case 'Student Welfare':
      return 'Student Welfare Office';
    default:
      return 'College Administrative Office';
  }
}

export interface ConcernValidationErrors {
  category?: string;
  subject?: string;
  description?: string;
}

export function validateConcernForm(input: {
  category: string;
  subject: string;
  description: string;
}): ConcernValidationErrors {
  const errors: ConcernValidationErrors = {};
  if (!input.category.trim()) {
    errors.category = 'Please select a concern category.';
  }
  if (input.subject.trim().length < 4) {
    errors.subject = 'Please enter a brief subject (at least 4 characters).';
  }
  if (input.description.trim().length < 10) {
    errors.description = 'Please describe the issue clearly (at least 10 characters).';
  }
  return errors;
}

const REPORT_STATUS_ORDER: Record<ReportStatus, number> = {
  submitted: 0,
  acknowledged: 1,
  under_review: 2,
  resolved: 3,
};

export function isValidGrievanceStatusTransition(
  current: ReportStatus,
  next: ReportStatus
): boolean {
  if (current === next) return true;
  if (current === 'resolved') return false;
  return REPORT_STATUS_ORDER[next] > REPORT_STATUS_ORDER[current];
}

export function formatReportStatusLabel(status: ReportStatus): string {
  switch (status) {
    case 'submitted':
      return 'Submitted';
    case 'acknowledged':
      return 'Acknowledged';
    case 'under_review':
      return 'Under Review';
    case 'resolved':
      return 'Resolved';
  }
}

export const PREDEFINED_SAFETY_SCENARIOS: PredefinedSafetyScenario[] = [
  {
    id: 'scenario-corridor-bullying',
    title: 'Scenario 1: Repeated Corridor Intimidation',
    incidentType: 'Bullying',
    location: 'East Stairwell Corridor (North Wing)',
    summary:
      'A fictional first-year report practicing confidential delivery for repeated verbal intimidation near the East Stairwell between classes.',
    guidanceNote: 'Routes directly to the Designated Welfare Officer without exposing any student ID.',
  },
  {
    id: 'scenario-orientation-ragging',
    title: 'Scenario 2: Unwelcome Senior-Batch Coercion',
    incidentType: 'Ragging',
    location: 'North Courtyard Seating',
    summary:
      'A fictional orientation report practicing anti-ragging intake, Welfare Officer review progression, and private code tracking.',
    guidanceNote: 'Routes directly to the Designated Welfare Officer with private status tracking.',
  },
  {
    id: 'scenario-accessibility-exclusion',
    title: 'Scenario 3: Lab Group Exclusion Concern',
    incidentType: 'Discrimination',
    location: 'Computer Science Laboratory B',
    summary:
      'A fictional confidential report practicing Welfare Officer follow-up when a student experiences unfair exclusion during lab allocation.',
    guidanceNote: 'Isolated exclusively for Designated Welfare Officers.',
  },
];

export function filterContactsForGuidance(
  contacts: SupportContact[],
  groups: SupportContactGroup[]
): SupportContact[] {
  return contacts.filter(
    (c) => groups.includes(c.groupKey) && c.isConfigured && Boolean(c.phone || c.email)
  );
}

export function verifyAuthenticatedAccountRecord(params: {
  hasProfile: boolean;
  roles: UserRole[];
  portal: 'campus' | 'admin';
}): { ok: true; roles: UserRole[] } | { ok: false; error: string } {
  if (!params.hasProfile) {
    return {
      ok: false,
      error:
        'Your account signed in, but no institutional profile was found. Please ask the college administrator to complete your profile setup.',
    };
  }
  if (params.roles.length === 0) {
    return {
      ok: false,
      error:
        'Your profile is active, but no campus role is assigned to your account yet. Please contact the college administrator.',
    };
  }
  if (!canSignInToPortal(params.roles, params.portal)) {
    return {
      ok: false,
      error:
        'Access denied. This account does not hold verified administrator or welfare officer privileges.',
    };
  }
  return { ok: true, roles: params.roles };
}

export type WelfareSection = 'overview' | 'active' | 'resolved' | 'profile';

const WELFARE_SECTIONS: WelfareSection[] = ['overview', 'active', 'resolved', 'profile'];

export function resolveWelfareSection(param?: string | null): WelfareSection {
  if (!param) return 'overview';
  const normalized = param.toLowerCase().trim() as WelfareSection;
  return WELFARE_SECTIONS.includes(normalized) ? normalized : 'overview';
}

export const SAFETY_INCIDENT_CATEGORIES = [
  'Ragging',
  'Bullying',
  'Harassment',
  'Discrimination',
  'Other',
] as const;

export interface WelfareCaseCounts {
  total: number;
  submitted: number;
  acknowledged: number;
  underReview: number;
  resolved: number;
  active: number;
}

export function getWelfareCaseCounts(reports: SafetyReport[]): WelfareCaseCounts {
  let submitted = 0;
  let acknowledged = 0;
  let underReview = 0;
  let resolved = 0;

  for (const r of reports) {
    if (r.status === 'submitted') submitted += 1;
    else if (r.status === 'acknowledged') acknowledged += 1;
    else if (r.status === 'under_review') underReview += 1;
    else if (r.status === 'resolved') resolved += 1;
  }

  return {
    total: reports.length,
    submitted,
    acknowledged,
    underReview,
    resolved,
    active: submitted + acknowledged + underReview,
  };
}

export function formatCaseReference(id: string): string {
  const cleaned = id.trim();
  if (!cleaned) return 'CASE-UNKNOWN';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(cleaned)) {
    return `SC-${cleaned.slice(0, 8).toUpperCase()}`;
  }
  return cleaned.toUpperCase();
}

export interface WelfareCaseFilterCriteria {
  scope: 'active' | 'resolved';
  category?: string;
  status?: string;
  searchQuery?: string;
  sortOrder?: 'newest' | 'oldest';
}

export function filterWelfareCases(
  reports: SafetyReport[],
  criteria: WelfareCaseFilterCriteria
): SafetyReport[] {
  const q = (criteria.searchQuery || '').trim().toLowerCase();
  const sortOrder = criteria.sortOrder === 'oldest' ? 'oldest' : 'newest';

  const filtered = reports.filter((r) => {
    if (criteria.scope === 'active' && r.status === 'resolved') return false;
    if (criteria.scope === 'resolved' && r.status !== 'resolved') return false;
    if (criteria.category && r.incidentType !== criteria.category) return false;
    if (criteria.status && r.status !== criteria.status) return false;

    if (q) {
      const ref = formatCaseReference(r.id);
      const haystack = [
        r.id,
        ref,
        r.incidentType,
        r.summary,
        r.location,
        r.incidentDate,
        r.isAnonymous ? 'anonymous' : 'confidential',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    const cmp = a.createdAt.localeCompare(b.createdAt);
    return sortOrder === 'oldest' ? cmp : -cmp;
  });
}

export function getForwardWelfareStatuses(current: ReportStatus): ReportStatus[] {
  const all: ReportStatus[] = ['acknowledged', 'under_review', 'resolved'];
  return all.filter((s) => s !== current && isValidGrievanceStatusTransition(current, s));
}

export function sanitizeSafetyReportForTracking(report: SafetyReport): SafetyReport {
  return {
    ...report,
    summary: '',
    location: '',
    incidentDate: '',
    submittedBy: null,
    internalNotes: [],
  };
}

