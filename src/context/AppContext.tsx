import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  DEMO_ACCOUNTS,
  DEMO_AUDIT_LOGS,
  DEMO_BOOK_DONATIONS,
  DEMO_DEPARTMENTS,
  DEMO_GRIEVANCES,
  DEMO_ITEM_CLAIMS,
  DEMO_LOST_FOUND,
  DEMO_RESERVATIONS,
  DEMO_RESOURCES,
  DEMO_SAFETY_REPORTS,
  DEMO_SUPPORT_CONTACTS,
  type DemoAccountRecord,
} from '../data/fixtures';
import {
  isSupabaseConfigured,
  setSessionPersistencePreference,
  supabase,
} from '../lib/supabase';
import type {
  AcademicResource,
  AuditLog,
  BookCondition,
  BookDonation,
  BookItemType,
  BookReservation,
  Department,
  Grievance,
  GrievanceCategory,
  InternalCaseNote,
  ItemClaim,
  LostFoundCategory,
  LostFoundItem,
  LostFoundType,
  Profile,
  ReportStatus,
  ResourceType,
  SafetyIncidentType,
  SafetyReport,
  SupportContact,
  SupportContactGroup,
  UserPreferences,
  UserRole,
} from '../types/domain';
import { buildDemoResourcePdfBlob } from '../utils/pdfDemo';
import {
  generateSafeStoragePath,
  generateTrackingToken,
  hashTrackingToken,
  labelFromSnapshotRole,
  resolveContributorLabel,
  validateUploadFile,
} from '../utils/security';
import {
  attemptAtomicBookReservation,
  formatReportStatusLabel,
  formatSupabaseSchemaOrRlsError,
  getDefaultOfficeForConcernCategory,
  isValidGrievanceStatusTransition,
  sanitizeSafetyReportForTracking,
  verifyAuthenticatedAccountRecord,
} from '../utils/workflows';

const DEMO_STORAGE_KEY = 'rac_ally_demo_state_v1';
const LOCAL_PREF_KEY = 'rac_ally_ui_prefs_v1';

interface DemoState {
  accounts: DemoAccountRecord[];
  departments: Department[];
  resources: AcademicResource[];
  donations: BookDonation[];
  reservations: BookReservation[];
  lostFoundItems: LostFoundItem[];
  claims: ItemClaim[];
  grievances: Grievance[];
  safetyReports: SafetyReport[];
  contacts: SupportContact[];
  auditLogs: AuditLog[];
}

function getInitialDemoState(): DemoState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoState;
    }
  } catch {
    // ignore storage parse failure and fall back to fixtures
  }
  return {
    accounts: DEMO_ACCOUNTS,
    departments: DEMO_DEPARTMENTS,
    resources: DEMO_RESOURCES,
    donations: DEMO_BOOK_DONATIONS,
    reservations: DEMO_RESERVATIONS,
    lostFoundItems: DEMO_LOST_FOUND,
    claims: DEMO_ITEM_CLAIMS,
    grievances: DEMO_GRIEVANCES,
    safetyReports: DEMO_SAFETY_REPORTS,
    contacts: DEMO_SUPPORT_CONTACTS,
    auditLogs: DEMO_AUDIT_LOGS,
  };
}

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AppContextValue {
  backendMode: 'supabase' | 'preview_demo';
  loading: boolean;
  connectionError: string | null;
  authError: string | null;
  clearAuthError: () => void;
  internalNotesSchemaReady: boolean;
  currentUser: Profile | null;
  preferences: UserPreferences;
  departments: Department[];
  profiles: Profile[];
  resources: AcademicResource[];
  donations: BookDonation[];
  reservations: BookReservation[];
  lostFoundItems: LostFoundItem[];
  claims: ItemClaim[];
  grievances: Grievance[];
  safetyReports: SafetyReport[];
  contacts: SupportContact[];
  auditLogs: AuditLog[];
  // Auth
  isPasswordRecovery: boolean;
  signIn: (
    email: string,
    password: string,
    portal: 'campus' | 'admin',
    persistSession?: boolean
  ) => Promise<ActionResult<Profile>>;
  signOut: () => Promise<void>;
  requestPasswordRecovery: (email: string) => Promise<ActionResult>;
  completePasswordRecovery: (newPassword: string) => Promise<ActionResult>;
  updateOwnProfile: (patch: { fullName: string; departmentId: string | null; academicYear: string | null; facultyDesignation: string | null }) => Promise<ActionResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<ActionResult>;
  // Vault
  uploadAcademicResource: (input: {
    title: string;
    description: string;
    departmentId: string;
    academicYear: string;
    semester: string;
    subject: string;
    resourceType: ResourceType;
    file: File;
    onProgress?: (pct: number) => void;
  }) => Promise<ActionResult<AcademicResource>>;
  getResourceFileUrl: (resource: AcademicResource) => Promise<ActionResult<string>>;
  moderateResource: (resourceId: string, decision: 'approved' | 'rejected' | 'removed') => Promise<ActionResult>;
  // Commons — Book Bank
  donateBook: (input: {
    title: string;
    author: string;
    itemType: BookItemType;
    departmentId: string;
    semester: string;
    condition: BookCondition;
    description: string;
    photoFile?: File | null;
    onProgress?: (pct: number) => void;
  }) => Promise<ActionResult<BookDonation>>;
  reserveBook: (donationId: string) => Promise<ActionResult<BookReservation>>;
  moderateBookDonation: (donationId: string, status: 'available' | 'collected' | 'removed') => Promise<ActionResult>;
  getCommonsImageUrl: (storagePath: string) => Promise<ActionResult<string>>;
  // Commons — Lost & Found
  reportLostFound: (input: {
    itemName: string;
    reportType: LostFoundType;
    category: LostFoundCategory;
    description: string;
    campusLocation: string;
    eventDate: string;
    photoFile?: File | null;
    onProgress?: (pct: number) => void;
  }) => Promise<ActionResult<LostFoundItem>>;
  submitItemClaim: (itemId: string, proofDescription: string) => Promise<ActionResult>;
  moderateLostFound: (itemId: string, status: 'open' | 'resolved' | 'removed') => Promise<ActionResult>;
  verifyItemClaim: (claimId: string, decision: 'verified' | 'rejected') => Promise<ActionResult>;
  // Support
  submitGrievance: (input: {
    category: GrievanceCategory;
    subject: string;
    description: string;
    location?: string;
    assignedOffice?: string;
    isAnonymous: boolean;
  }) => Promise<ActionResult<{ trackingToken: string; assignedOffice: string }>>;
  lookupGrievanceByToken: (token: string) => Promise<ActionResult<Grievance>>;
  updateGrievanceStatus: (
    grievanceId: string,
    status: ReportStatus,
    note: string,
    assignedOffice?: string
  ) => Promise<ActionResult>;
  submitSafetyReport: (input: {
    incidentType: SafetyIncidentType;
    summary: string;
    location: string;
    incidentDate: string;
    isAnonymous: boolean;
  }) => Promise<ActionResult<{ trackingToken: string }>>;
  lookupSafetyReportByToken: (token: string) => Promise<ActionResult<SafetyReport>>;
  updateSafetyReportStatus: (
    reportId: string,
    status: ReportStatus,
    note: string,
    internalNote?: string
  ) => Promise<ActionResult>;
  addSafetyReportInternalNote: (reportId: string, note: string) => Promise<ActionResult>;
  // Admin management
  toggleFacultyVerification: (profileId: string, verified: boolean) => Promise<ActionResult>;
  createSupportContact: (input: {
    groupKey: SupportContactGroup;
    title: string;
    roleLabel: string;
    phone: string | null;
    email: string | null;
    availability: string;
  }) => Promise<ActionResult>;
  updateSupportContact: (contactId: string, patch: Partial<SupportContact>) => Promise<ActionResult>;
  deleteSupportContact: (contactId: string) => Promise<ActionResult>;
  addDepartmentSubject: (departmentId: string, subject: string) => Promise<ActionResult>;
  createDepartment: (code: string, name: string) => Promise<ActionResult>;
  resetDemoFixtures: () => void;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  notifyResourceUpdates: true,
  notifyBookReservations: true,
  notifyClaimUpdates: true,
  reducedMotion: false,
};

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const backendMode = isSupabaseConfigured ? 'supabase' : 'preview_demo';

  const [demoState, setDemoState] = useState<DemoState>(getInitialDemoState);

  // Live Supabase state (never use simulated auth when Supabase is unconfigured)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const signingInRef = useRef<boolean>(false);
  const [supaUser, setSupaUser] = useState<Profile | null>(null);
  const [supaPreferences, setSupaPreferences] = useState<UserPreferences>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_PREF_KEY);
      if (raw) return { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<UserPreferences>) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PREFERENCES;
  });
  const [supaDepartments, setSupaDepartments] = useState<Department[]>([]);
  const [supaProfiles, setSupaProfiles] = useState<Profile[]>([]);
  const [supaResources, setSupaResources] = useState<AcademicResource[]>([]);
  const [supaDonations, setSupaDonations] = useState<BookDonation[]>([]);
  const [supaReservations, setSupaReservations] = useState<BookReservation[]>([]);
  const [supaLostFound, setSupaLostFound] = useState<LostFoundItem[]>([]);
  const [supaClaims, setSupaClaims] = useState<ItemClaim[]>([]);
  const [supaGrievances, setSupaGrievances] = useState<Grievance[]>([]);
  const [supaSafetyReports, setSupaSafetyReports] = useState<SafetyReport[]>([]);
  const [internalNotesSchemaReady, setInternalNotesSchemaReady] = useState<boolean>(true);
  const [supaContacts, setSupaContacts] = useState<SupportContact[]>([]);
  const [supaAuditLogs, setSupaAuditLogs] = useState<AuditLog[]>([]);

  // Persist preview demo fixtures only (never persists authenticated sessions)
  useEffect(() => {
    if (backendMode === 'preview_demo') {
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoState));
      } catch {
        // ignore quota errors
      }
    }
  }, [backendMode, demoState]);

  // Never simulate an authenticated user when Supabase is unconfigured
  const currentUser = backendMode === 'supabase' ? supaUser : null;
  const preferences = supaPreferences;

  // Apply reducedMotion setting directly to <html>
  useEffect(() => {
    document.documentElement.setAttribute(
      'data-reduced-motion',
      preferences.reducedMotion ? 'true' : 'false'
    );
  }, [preferences.reducedMotion]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const refreshSupabaseData = useCallback(
    async (
      uid: string | null,
      options?: { isBoot?: boolean; knownProfile?: Profile }
    ) => {
      if (!supabase) return;
      if (options?.isBoot) {
        setLoading(true);
      }
      setConnectionError(null);
      try {
        if (!uid) {
          setSupaUser(null);
          setSupaProfiles([]);
          setSupaResources([]);
          setSupaDonations([]);
          setSupaReservations([]);
          setSupaLostFound([]);
          setSupaClaims([]);
          setSupaGrievances([]);
          setSupaSafetyReports([]);
          setSupaAuditLogs([]);
          setSupaPreferences(DEFAULT_PREFERENCES);
          return;
        }

        const [
          { data: deptRows, error: deptErr },
          { data: contactRows },
          { data: ownProfileRow, error: ownProfileErr },
          { data: ownRoleRows, error: ownRoleErr },
        ] = await Promise.all([
          supabase.from('departments').select('*').order('name'),
          supabase.from('support_contacts').select('*').order('sort_order'),
          supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
          supabase.from('user_roles').select('role').eq('user_id', uid),
        ]);

        if (deptErr) {
          const msg = formatSupabaseSchemaOrRlsError(deptErr, 'departments');
          setAuthError(msg);
          setConnectionError(msg);
          if (!options?.knownProfile) {
            setSupaUser(null);
          }
          return;
        }

        if (ownProfileErr) {
          const msg = formatSupabaseSchemaOrRlsError(ownProfileErr, 'profile records');
          setAuthError(msg);
          await supabase.auth.signOut();
          setSupaUser(null);
          return;
        }

        if (ownRoleErr) {
          const msg = formatSupabaseSchemaOrRlsError(ownRoleErr, 'role assignments');
          setAuthError(msg);
          await supabase.auth.signOut();
          setSupaUser(null);
          return;
        }

        const mappedDepts: Department[] = (deptRows || []).map((d) => ({
          id: d.id,
          code: d.code,
          name: d.name,
          subjects: Array.isArray(d.subjects) ? d.subjects : [],
        }));
        setSupaDepartments(mappedDepts);
        const deptMap = new Map(mappedDepts.map((d) => [d.id, d.name]));

        setSupaContacts(
          (contactRows || []).map((c) => ({
            id: c.id,
            groupKey: c.group_key,
            title: c.title,
            roleLabel: c.role_label || '',
            phone: c.phone,
            email: c.email,
            availability: c.availability || '',
            sortOrder: c.sort_order,
            isConfigured: c.is_configured,
          }))
        );

        const ownRoles = (ownRoleRows || []).map((r) => r.role as UserRole);
        const accountCheck = verifyAuthenticatedAccountRecord({
          hasProfile: Boolean(ownProfileRow),
          roles: ownRoles,
          portal: 'campus',
        });

        if (!accountCheck.ok) {
          setAuthError(accountCheck.error);
          await supabase.auth.signOut();
          setSupaUser(null);
          return;
        }

        const verifiedSelf: Profile = options?.knownProfile || {
          id: ownProfileRow!.id,
          fullName: ownProfileRow!.full_name,
          email: ownProfileRow!.email,
          departmentId: ownProfileRow!.department_id,
          departmentName: ownProfileRow!.department_id
            ? deptMap.get(ownProfileRow!.department_id)
            : undefined,
          academicYear: ownProfileRow!.academic_year,
          facultyDesignation: ownProfileRow!.faculty_designation,
          avatarUrl: ownProfileRow!.avatar_url,
          isVerifiedFaculty: ownProfileRow!.is_verified_faculty,
          roles: accountCheck.roles,
          createdAt: ownProfileRow!.created_at,
        };

        setAuthError(null);
        setSupaUser(verifiedSelf);

        const isWelfareOfficer = accountCheck.roles.includes('welfare_officer');
        const [
          { data: profRows },
          { data: attrRows },
          { data: roleRows },
          { data: prefRow },
          { data: resRows },
          { data: bookRows },
          { data: reservationRows },
          { data: lfRows },
          { data: claimRows },
          { data: grievanceRows },
          { data: safetyRows },
          internalNotesRes,
          { data: logRows },
        ] = await Promise.all([
          supabase.from('profiles').select('*'),
          supabase.rpc('get_campus_attributions').then((res) => (res.error ? { data: null } : res)),
          supabase.from('user_roles').select('*'),
          supabase.from('user_preferences').select('*').eq('user_id', uid).maybeSingle(),
          supabase.from('academic_resources').select('*').order('created_at', { ascending: false }),
          supabase.from('book_donations').select('*').order('created_at', { ascending: false }),
          supabase.from('book_reservations').select('*').order('reserved_at', { ascending: false }),
          supabase.from('lost_found_items').select('*').order('created_at', { ascending: false }),
          supabase.from('item_claims').select('*').order('created_at', { ascending: false }),
          supabase.from('grievances').select('*, grievance_updates(*)').order('created_at', { ascending: false }),
          supabase.from('safety_reports').select('*, safety_report_updates(*)').order('created_at', { ascending: false }),
          isWelfareOfficer
            ? supabase
                .from('safety_report_internal_notes')
                .select('*')
                .order('created_at', { ascending: true })
            : Promise.resolve({ data: null, error: null }),
          supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
        ]);

        const roleMap = new Map<string, UserRole[]>();
        for (const r of roleRows || []) {
          const list = roleMap.get(r.user_id) || [];
          list.push(r.role as UserRole);
          roleMap.set(r.user_id, list);
        }

        const profilesMapped: Profile[] = (profRows || []).map((p) => ({
          id: p.id,
          fullName: p.full_name,
          email: p.email,
          departmentId: p.department_id,
          departmentName: p.department_id ? deptMap.get(p.department_id) : undefined,
          academicYear: p.academic_year,
          facultyDesignation: p.faculty_designation,
          avatarUrl: p.avatar_url,
          isVerifiedFaculty: p.is_verified_faculty,
          roles: roleMap.get(p.id) || [],
          createdAt: p.created_at,
        }));
        setSupaProfiles(profilesMapped);

        const attributionNameMap = new Map<string, string>();
        for (const a of (attrRows as Array<{ id: string; full_name: string }> | null) || []) {
          attributionNameMap.set(a.id, a.full_name);
        }
        const profileMap = new Map(profilesMapped.map((p) => [p.id, p]));
        profileMap.set(verifiedSelf.id, verifiedSelf);
        const resolveDisplayName = (id: string | null | undefined, fallback: string) =>
          (id ? profileMap.get(id)?.fullName || attributionNameMap.get(id) : undefined) || fallback;

      if (prefRow) {
        setSupaPreferences({
          notifyResourceUpdates: prefRow.notify_resource_updates,
          notifyBookReservations: prefRow.notify_book_reservations,
          notifyClaimUpdates: prefRow.notify_claim_updates,
          reducedMotion: prefRow.reduced_motion,
        });
      }

      setSupaResources(
        (resRows || []).map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          departmentId: r.department_id,
          departmentName: deptMap.get(r.department_id) || 'Department',
          academicYear: r.academic_year,
          semester: r.semester,
          subject: r.subject,
          resourceType: r.resource_type,
          storagePath: r.storage_path,
          fileName: r.file_name,
          fileSizeBytes: r.file_size_bytes,
          mimeType: r.mime_type,
          uploadedBy: r.uploaded_by,
          contributorName: resolveDisplayName(r.uploaded_by, 'Campus Member'),
          contributorRoleSnapshot: r.contributor_role_snapshot,
          contributorLabel: labelFromSnapshotRole(r.contributor_role_snapshot),
          status: r.status,
          createdAt: r.created_at,
        }))
      );

      const donationsMapped: BookDonation[] = (bookRows || []).map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author || '',
        itemType: b.item_type,
        departmentId: b.department_id,
        departmentName: deptMap.get(b.department_id) || 'Department',
        semester: b.semester,
        condition: b.condition,
        description: b.description,
        photoPath: b.photo_path,
        donatedBy: b.donated_by,
        donorName: resolveDisplayName(b.donated_by, 'Campus Contributor'),
        status: b.status,
        createdAt: b.created_at,
      }));
      setSupaDonations(donationsMapped);
      const donationMap = new Map(donationsMapped.map((d) => [d.id, d.title]));

      setSupaReservations(
        (reservationRows || []).map((r) => ({
          id: r.id,
          donationId: r.donation_id,
          donationTitle: donationMap.get(r.donation_id) || 'Book Bank Item',
          reservedBy: r.reserved_by,
          reservedByName: resolveDisplayName(r.reserved_by, 'Student'),
          status: r.status,
          collectionCode: r.collection_code,
          reservedAt: r.reserved_at,
          collectedAt: r.collected_at,
        }))
      );

      const lfMapped: LostFoundItem[] = (lfRows || []).map((i) => ({
        id: i.id,
        itemName: i.item_name,
        reportType: i.report_type,
        category: i.category,
        description: i.description,
        campusLocation: i.campus_location,
        eventDate: i.event_date,
        photoPath: i.photo_path,
        reportedBy: i.reported_by,
        reporterName: resolveDisplayName(i.reported_by, 'Campus Member'),
        status: i.status,
        createdAt: i.created_at,
      }));
      setSupaLostFound(lfMapped);
      const lfMap = new Map(lfMapped.map((i) => [i.id, i.itemName]));

      setSupaClaims(
        (claimRows || []).map((c) => ({
          id: c.id,
          itemId: c.item_id,
          itemName: lfMap.get(c.item_id) || 'Campus Item',
          claimantId: c.claimant_id,
          claimantName: resolveDisplayName(c.claimant_id, 'Campus Member'),
          proofDescription: c.proof_description,
          status: c.status,
          createdAt: c.created_at,
        }))
      );

      setSupaGrievances(
        (grievanceRows || []).map((g) => ({
          id: g.id,
          category: g.category,
          subject: g.subject,
          description: g.description,
          location: g.location || '',
          assignedOffice: g.assigned_office || getDefaultOfficeForConcernCategory(g.category),
          assignedTo: g.assigned_to || null,
          isAnonymous: g.is_anonymous,
          submittedBy: g.submitted_by,
          trackingTokenHash: g.tracking_token_hash,
          status: g.status,
          isDemonstration: g.is_demonstration,
          updates: (g.grievance_updates || [])
            .map((u: Record<string, string>) => ({
              id: u.id,
              status: u.status as ReportStatus,
              note: u.note,
              createdAt: u.created_at,
            }))
            .sort((a: { createdAt: string }, b: { createdAt: string }) =>
              a.createdAt.localeCompare(b.createdAt)
            ),
          createdAt: g.created_at,
        }))
      );

      const internalNotesMap = new Map<string, InternalCaseNote[]>();
      if (isWelfareOfficer) {
        const notesErr = internalNotesRes.error;
        if (notesErr) {
          const code = notesErr.code || '';
          const msg = (notesErr.message || '').toLowerCase();
          if (
            code === '42P01' ||
            code === 'PGRST205' ||
            msg.includes('does not exist') ||
            msg.includes('schema cache')
          ) {
            setInternalNotesSchemaReady(false);
          }
        } else {
          setInternalNotesSchemaReady(true);
          for (const n of internalNotesRes.data || []) {
            const list = internalNotesMap.get(n.report_id) || [];
            list.push({
              id: n.id,
              reportId: n.report_id,
              note: n.note,
              authorId: n.author_id || null,
              authorName: resolveDisplayName(n.author_id, 'Welfare Officer'),
              createdAt: n.created_at,
            });
            internalNotesMap.set(n.report_id, list);
          }
        }
      }

      setSupaSafetyReports(
        (safetyRows || []).map((s) => ({
          id: s.id,
          incidentType: s.incident_type,
          summary: s.summary,
          location: s.location || '',
          incidentDate: s.incident_date || '',
          isAnonymous: s.is_anonymous,
          submittedBy: s.submitted_by,
          trackingTokenHash: s.tracking_token_hash,
          status: s.status,
          isDemonstration: s.is_demonstration,
          updates: (s.safety_report_updates || [])
            .map((u: Record<string, string>) => ({
              id: u.id,
              status: u.status as ReportStatus,
              note: u.note,
              createdAt: u.created_at,
            }))
            .sort((a: { createdAt: string }, b: { createdAt: string }) =>
              a.createdAt.localeCompare(b.createdAt)
            ),
          internalNotes: internalNotesMap.get(s.id) || [],
          createdAt: s.created_at,
        }))
      );

      setSupaAuditLogs(
        (logRows || []).map((l) => ({
          id: l.id,
          actorId: l.actor_id,
          actorName: resolveDisplayName(l.actor_id, 'System'),
          action: l.action,
          entityType: l.entity_type,
          entityId: l.entity_id || '',
          details: typeof l.details === 'string' ? l.details : JSON.stringify(l.details),
          createdAt: l.created_at,
        }))
      );
    } catch (err) {
      setConnectionError(err instanceof Error ? err.message : 'Unable to reach Supabase backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setAuthError(error.message);
          setLoading(false);
          return;
        }
        refreshSupabaseData(data.session?.user?.id ?? null, { isBoot: true });
      })
      .catch((err) => {
        if (!mounted) return;
        setAuthError(err instanceof Error ? err.message : 'Unable to restore authentication session.');
        setLoading(false);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      // Avoid racing with signIn() while it performs strict profile + role checks
      if (signingInRef.current) return;
      refreshSupabaseData(session?.user?.id ?? null);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [refreshSupabaseData]);

  const appendDemoAudit = (actor: Profile, action: string, entityType: string, entityId: string, details: string): AuditLog => ({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    actorId: actor.id,
    actorName: actor.fullName,
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });

  // --------------------------------------------------------------------------
  // Authentication Actions (Strictly Supabase Auth + Trusted DB Roles)
  // --------------------------------------------------------------------------
  const signIn: AppContextValue['signIn'] = async (
    email,
    password,
    portal,
    persistSession = true
  ) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Please enter both your institutional email and password.' };
    }

    if (backendMode !== 'supabase' || !supabase) {
      return {
        ok: false,
        error:
          'Supabase Authentication is not configured in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to sign in.',
      };
    }

    setAuthError(null);
    setSessionPersistencePreference(persistSession);
    signingInRef.current = true;

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error || !data.user) {
        const msg =
          error?.message?.toLowerCase().includes('email not confirmed')
            ? 'Your email address is not confirmed yet in Supabase Authentication. Confirm the user in Supabase Auth or via the verification email.'
            : error?.message || 'Unable to verify institutional credentials.';
        return { ok: false, error: msg };
      }

      const [
        { data: roleRows, error: roleErr },
        { data: profileRow, error: profileErr },
        { data: deptRows, error: deptErr },
      ] = await Promise.all([
        supabase.from('user_roles').select('role').eq('user_id', data.user.id),
        supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle(),
        supabase.from('departments').select('id, name'),
      ]);

      if (roleErr) {
        const msg = formatSupabaseSchemaOrRlsError(roleErr, 'role assignments');
        await supabase.auth.signOut();
        setSupaUser(null);
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      if (profileErr) {
        const msg = formatSupabaseSchemaOrRlsError(profileErr, 'profile records');
        await supabase.auth.signOut();
        setSupaUser(null);
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      if (deptErr) {
        const msg = formatSupabaseSchemaOrRlsError(deptErr, 'departments');
        await supabase.auth.signOut();
        setSupaUser(null);
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      const dbRoles = (roleRows || []).map((r) => r.role as UserRole);
      const accountCheck = verifyAuthenticatedAccountRecord({
        hasProfile: Boolean(profileRow),
        roles: dbRoles,
        portal,
      });

      if (!accountCheck.ok) {
        await supabase.auth.signOut();
        setSupaUser(null);
        setAuthError(accountCheck.error);
        return { ok: false, error: accountCheck.error };
      }

      const deptName = profileRow!.department_id
        ? (deptRows || []).find((d) => d.id === profileRow!.department_id)?.name
        : undefined;

      const authenticatedProfile: Profile = {
        id: data.user.id,
        fullName: profileRow!.full_name,
        email: profileRow!.email,
        departmentId: profileRow!.department_id ?? null,
        departmentName: deptName,
        academicYear: profileRow!.academic_year ?? null,
        facultyDesignation: profileRow!.faculty_designation ?? null,
        avatarUrl: profileRow!.avatar_url ?? null,
        isVerifiedFaculty: Boolean(profileRow!.is_verified_faculty),
        roles: accountCheck.roles,
        createdAt: profileRow!.created_at || new Date().toISOString(),
      };

      setSupaUser(authenticatedProfile);
      await refreshSupabaseData(data.user.id, { knownProfile: authenticatedProfile });
      return { ok: true, data: authenticatedProfile };
    } finally {
      signingInRef.current = false;
    }
  };

  const signOut = async () => {
    setIsPasswordRecovery(false);
    setAuthError(null);
    if (backendMode === 'supabase' && supabase) {
      await supabase.auth.signOut();
    }
    setSupaUser(null);
    setSupaProfiles([]);
    setSupaResources([]);
    setSupaDonations([]);
    setSupaReservations([]);
    setSupaLostFound([]);
    setSupaClaims([]);
    setSupaGrievances([]);
    setSupaSafetyReports([]);
    setSupaAuditLogs([]);
  };

  const requestPasswordRecovery: AppContextValue['requestPasswordRecovery'] = async (email) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return { ok: false, error: 'Please enter your institutional email address.' };
    }
    if (backendMode !== 'supabase' || !supabase) {
      return {
        ok: false,
        error:
          'Password recovery requires Supabase Authentication (VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY).',
      };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  };

  const completePasswordRecovery: AppContextValue['completePasswordRecovery'] = async (newPassword) => {
    if (newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters.' };
    }
    if (backendMode !== 'supabase' || !supabase) {
      return { ok: false, error: 'Supabase Authentication is not configured.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, error: error.message };
    }
    setIsPasswordRecovery(false);
    const { data } = await supabase.auth.getSession();
    await refreshSupabaseData(data.session?.user?.id ?? null);
    return { ok: true };
  };

  const updateOwnProfile: AppContextValue['updateOwnProfile'] = async (patch) => {
    if (!currentUser) return { ok: false, error: 'Sign in required.' };
    if (!patch.fullName.trim()) return { ok: false, error: 'Display name is required.' };

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: patch.fullName.trim(),
          department_id: patch.departmentId,
          academic_year: patch.academicYear,
          faculty_designation: patch.facultyDesignation,
        })
        .eq('id', currentUser.id);
      if (error) return { ok: false, error: error.message };
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    const deptName = demoState.departments.find((d) => d.id === patch.departmentId)?.name;
    setDemoState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((acc) =>
        acc.id === currentUser.id
          ? {
              ...acc,
              profile: {
                ...acc.profile,
                fullName: patch.fullName.trim(),
                departmentId: patch.departmentId,
                departmentName: deptName,
                academicYear: patch.academicYear,
                facultyDesignation: patch.facultyDesignation,
              },
            }
          : acc
      ),
    }));
    return { ok: true };
  };

  const changePassword: AppContextValue['changePassword'] = async (currentPassword, newPassword) => {
    if (!currentUser) return { ok: false, error: 'Sign in required.' };
    if (newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters.' };
    }

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }

    const acc = demoState.accounts.find((a) => a.id === currentUser.id);
    if (!acc || acc.password !== currentPassword) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    setDemoState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === currentUser.id ? { ...a, password: newPassword } : a
      ),
    }));
    return { ok: true };
  };

  const updatePreferences: AppContextValue['updatePreferences'] = async (patch) => {
    const next = { ...supaPreferences, ...patch };
    setSupaPreferences(next);
    try {
      localStorage.setItem(LOCAL_PREF_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }

    if (!currentUser || backendMode !== 'supabase' || !supabase) {
      return { ok: true };
    }

    const { error } = await supabase.from('user_preferences').upsert({
      user_id: currentUser.id,
      notify_resource_updates: next.notifyResourceUpdates,
      notify_book_reservations: next.notifyBookReservations,
      notify_claim_updates: next.notifyClaimUpdates,
      reduced_motion: next.reducedMotion,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  };

  // --------------------------------------------------------------------------
  // Vault Operations
  // --------------------------------------------------------------------------
  const uploadAcademicResource: AppContextValue['uploadAcademicResource'] = async (input) => {
    if (!currentUser) return { ok: false, error: 'Please sign in to upload academic resources.' };
    if (!input.title.trim() || !input.departmentId || !input.subject) {
      return { ok: false, error: 'Please complete title, department, and subject.' };
    }

    const validation = validateUploadFile(input.file, 'vault_pdf');
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const storagePath = generateSafeStoragePath(currentUser.id, input.file.name);

    if (backendMode === 'supabase' && supabase) {
      input.onProgress?.(25);
      const { error: upErr } = await supabase.storage
        .from('vault-documents')
        .upload(storagePath, input.file, { contentType: 'application/pdf', upsert: false });
      if (upErr) return { ok: false, error: upErr.message };
      input.onProgress?.(70);

      const { data: inserted, error: insErr } = await supabase
        .from('academic_resources')
        .insert({
          title: input.title.trim(),
          description: input.description.trim(),
          department_id: input.departmentId,
          academic_year: input.academicYear,
          semester: input.semester,
          subject: input.subject,
          resource_type: input.resourceType,
          storage_path: storagePath,
          file_name: input.file.name,
          file_size_bytes: input.file.size,
          mime_type: 'application/pdf',
          uploaded_by: currentUser.id,
        })
        .select('*')
        .single();

      if (insErr) return { ok: false, error: insErr.message };
      input.onProgress?.(100);
      await refreshSupabaseData(currentUser.id);
      const deptName = supaDepartments.find((d) => d.id === input.departmentId)?.name || '';
      const resolved = resolveContributorLabel(currentUser.roles, currentUser.isVerifiedFaculty);
      return {
        ok: true,
        data: {
          id: inserted.id,
          title: inserted.title,
          description: inserted.description,
          departmentId: inserted.department_id,
          departmentName: deptName,
          academicYear: inserted.academic_year,
          semester: inserted.semester,
          subject: inserted.subject,
          resourceType: inserted.resource_type,
          storagePath: inserted.storage_path,
          fileName: inserted.file_name,
          fileSizeBytes: inserted.file_size_bytes,
          mimeType: inserted.mime_type,
          uploadedBy: currentUser.id,
          contributorName: currentUser.fullName,
          contributorRoleSnapshot: resolved.snapshotRole,
          contributorLabel: resolved.label,
          status: inserted.status,
          createdAt: inserted.created_at,
        },
      };
    }

    // Trusted role resolution (cannot be spoofed from UI)
    const resolved = resolveContributorLabel(currentUser.roles, currentUser.isVerifiedFaculty);
    const deptName = demoState.departments.find((d) => d.id === input.departmentId)?.name || 'Department';
    const blobUrl = URL.createObjectURL(input.file);
    const created: AcademicResource = {
      id: `res-${Date.now()}`,
      title: input.title.trim(),
      description: input.description.trim(),
      departmentId: input.departmentId,
      departmentName: deptName,
      academicYear: input.academicYear,
      semester: input.semester,
      subject: input.subject,
      resourceType: input.resourceType,
      storagePath,
      fileName: input.file.name,
      fileSizeBytes: input.file.size,
      mimeType: 'application/pdf',
      uploadedBy: currentUser.id,
      contributorName: currentUser.fullName,
      contributorRoleSnapshot: resolved.snapshotRole,
      contributorLabel: resolved.label,
      status: resolved.initialStatus,
      createdAt: new Date().toISOString(),
      isDemoFixture: false,
      demoBlobUrl: blobUrl,
    };

    setDemoState((prev) => ({
      ...prev,
      resources: [created, ...prev.resources],
    }));

    return { ok: true, data: created };
  };

  const getResourceFileUrl: AppContextValue['getResourceFileUrl'] = async (resource) => {
    if (backendMode === 'supabase' && supabase) {
      const { data, error } = await supabase.storage
        .from('vault-documents')
        .createSignedUrl(resource.storagePath, 120);
      if (error || !data?.signedUrl) {
        return { ok: false, error: error?.message || 'Unable to generate download link.' };
      }
      return { ok: true, data: data.signedUrl };
    }

    if (resource.demoBlobUrl) {
      return { ok: true, data: resource.demoBlobUrl };
    }
    const blob = buildDemoResourcePdfBlob(resource);
    const url = URL.createObjectURL(blob);
    return { ok: true, data: url };
  };

  const moderateResource: AppContextValue['moderateResource'] = async (resourceId, decision) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('academic_resources')
        .update({ status: decision, approved_by: currentUser.id })
        .eq('id', resourceId);
      if (error) return { ok: false, error: error.message };
      await supabase.from('audit_logs').insert({
        actor_id: currentUser.id,
        action: `RESOURCE_${decision.toUpperCase()}`,
        entity_type: 'academic_resources',
        entity_id: resourceId,
        details: { decision },
      });
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      resources: prev.resources.map((r) => (r.id === resourceId ? { ...r, status: decision } : r)),
      auditLogs: [
        appendDemoAudit(currentUser, `RESOURCE_${decision.toUpperCase()}`, 'academic_resources', resourceId, `Marked resource as ${decision}.`),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  // --------------------------------------------------------------------------
  // Commons — Book Bank
  // --------------------------------------------------------------------------
  const donateBook: AppContextValue['donateBook'] = async (input) => {
    if (!currentUser) return { ok: false, error: 'Please sign in to contribute a book or essential.' };
    if (!input.title.trim() || !input.description.trim()) {
      return { ok: false, error: 'Title and description are required.' };
    }

    let photoPath: string | null = null;
    if (input.photoFile) {
      const check = validateUploadFile(input.photoFile, 'commons_image');
      if (!check.valid) return { ok: false, error: check.error };
      photoPath = generateSafeStoragePath(currentUser.id, input.photoFile.name);
      if (backendMode === 'supabase' && supabase) {
        input.onProgress?.(30);
        const { error: upErr } = await supabase.storage
          .from('commons-images')
          .upload(photoPath, input.photoFile, { upsert: false });
        if (upErr) return { ok: false, error: upErr.message };
        input.onProgress?.(75);
      } else {
        photoPath = URL.createObjectURL(input.photoFile);
      }
    }

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.from('book_donations').insert({
        title: input.title.trim(),
        author: input.author.trim(),
        item_type: input.itemType,
        department_id: input.departmentId,
        semester: input.semester,
        condition: input.condition,
        description: input.description.trim(),
        photo_path: photoPath,
        donated_by: currentUser.id,
      });
      if (error) return { ok: false, error: error.message };
      input.onProgress?.(100);
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    const deptName = demoState.departments.find((d) => d.id === input.departmentId)?.name || 'Department';
    const created: BookDonation = {
      id: `book-${Date.now()}`,
      title: input.title.trim(),
      author: input.author.trim(),
      itemType: input.itemType,
      departmentId: input.departmentId,
      departmentName: deptName,
      semester: input.semester,
      condition: input.condition,
      description: input.description.trim(),
      photoPath,
      donatedBy: currentUser.id,
      donorName: currentUser.fullName,
      status: 'pending_approval',
      createdAt: new Date().toISOString(),
    };

    setDemoState((prev) => ({
      ...prev,
      donations: [created, ...prev.donations],
    }));
    return { ok: true, data: created };
  };

  const reserveBook: AppContextValue['reserveBook'] = async (donationId) => {
    if (!currentUser) return { ok: false, error: 'Please sign in to reserve from the Book Bank.' };

    if (backendMode === 'supabase' && supabase) {
      const { data, error } = await supabase.rpc('reserve_book_atomic', { p_donation_id: donationId });
      if (error) return { ok: false, error: error.message };
      await refreshSupabaseData(currentUser.id);
      return {
        ok: true,
        data: {
          id: data.reservation_id,
          donationId,
          donationTitle: supaDonations.find((d) => d.id === donationId)?.title || 'Book Bank Item',
          reservedBy: currentUser.id,
          reservedByName: currentUser.fullName,
          status: 'active',
          collectionCode: data.collection_code,
          reservedAt: new Date().toISOString(),
          collectedAt: null,
        },
      };
    }

    const result = attemptAtomicBookReservation(
      demoState.donations,
      demoState.reservations,
      donationId,
      currentUser.id,
      currentUser.fullName
    );
    if (!result.ok) return { ok: false, error: result.error };

    setDemoState((prev) => ({
      ...prev,
      donations: result.donations,
      reservations: result.reservations,
    }));
    return { ok: true, data: result.reservation };
  };

  const moderateBookDonation: AppContextValue['moderateBookDonation'] = async (donationId, status) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('book_donations')
        .update({ status, approved_by: currentUser.id })
        .eq('id', donationId);
      if (error) return { ok: false, error: error.message };
      if (status === 'collected') {
        await supabase
          .from('book_reservations')
          .update({ status: 'collected', collected_at: new Date().toISOString() })
          .eq('donation_id', donationId)
          .eq('status', 'active');
      }
      await supabase.from('audit_logs').insert({
        actor_id: currentUser.id,
        action: `BOOK_${status.toUpperCase()}`,
        entity_type: 'book_donations',
        entity_id: donationId,
        details: { status },
      });
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      donations: prev.donations.map((d) => (d.id === donationId ? { ...d, status } : d)),
      reservations:
        status === 'collected'
          ? prev.reservations.map((r) =>
              r.donationId === donationId
                ? { ...r, status: 'collected', collectedAt: new Date().toISOString() }
                : r
            )
          : prev.reservations,
      auditLogs: [
        appendDemoAudit(currentUser, `BOOK_${status.toUpperCase()}`, 'book_donations', donationId, `Updated donation status to ${status}.`),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const getCommonsImageUrl: AppContextValue['getCommonsImageUrl'] = useCallback(async (storagePath) => {
    if (!storagePath) {
      return { ok: false, error: 'No image path provided.' };
    }
    if (
      storagePath.startsWith('blob:') ||
      storagePath.startsWith('http://') ||
      storagePath.startsWith('https://') ||
      storagePath.startsWith('data:')
    ) {
      return { ok: true, data: storagePath };
    }
    if (backendMode === 'supabase' && supabase) {
      const { data, error } = await supabase.storage
        .from('commons-images')
        .createSignedUrl(storagePath, 180);
      if (error || !data?.signedUrl) {
        return { ok: false, error: error?.message || 'Unable to load image.' };
      }
      return { ok: true, data: data.signedUrl };
    }
    return { ok: false, error: 'Image unavailable.' };
  }, [backendMode]);

  // --------------------------------------------------------------------------
  // Commons — Lost & Found
  // --------------------------------------------------------------------------
  const reportLostFound: AppContextValue['reportLostFound'] = async (input) => {
    if (!currentUser) return { ok: false, error: 'Please sign in to report a lost or found item.' };
    if (!input.itemName.trim() || !input.campusLocation.trim() || !input.description.trim()) {
      return { ok: false, error: 'Item name, location, and description are required.' };
    }

    let photoPath: string | null = null;
    if (input.photoFile) {
      const check = validateUploadFile(input.photoFile, 'commons_image');
      if (!check.valid) return { ok: false, error: check.error };
      photoPath = generateSafeStoragePath(currentUser.id, input.photoFile.name);
      if (backendMode === 'supabase' && supabase) {
        input.onProgress?.(30);
        const { error: upErr } = await supabase.storage
          .from('commons-images')
          .upload(photoPath, input.photoFile, { upsert: false });
        if (upErr) return { ok: false, error: upErr.message };
        input.onProgress?.(75);
      } else {
        photoPath = URL.createObjectURL(input.photoFile);
      }
    }

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.from('lost_found_items').insert({
        item_name: input.itemName.trim(),
        report_type: input.reportType,
        category: input.category,
        description: input.description.trim(),
        campus_location: input.campusLocation.trim(),
        event_date: input.eventDate,
        photo_path: photoPath,
        reported_by: currentUser.id,
      });
      if (error) return { ok: false, error: error.message };
      input.onProgress?.(100);
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    const created: LostFoundItem = {
      id: `lf-${Date.now()}`,
      itemName: input.itemName.trim(),
      reportType: input.reportType,
      category: input.category,
      description: input.description.trim(),
      campusLocation: input.campusLocation.trim(),
      eventDate: input.eventDate,
      photoPath,
      reportedBy: currentUser.id,
      reporterName: currentUser.fullName,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    setDemoState((prev) => ({
      ...prev,
      lostFoundItems: [created, ...prev.lostFoundItems],
    }));
    return { ok: true, data: created };
  };

  const submitItemClaim: AppContextValue['submitItemClaim'] = async (itemId, proofDescription) => {
    if (!currentUser) return { ok: false, error: 'Please sign in to submit an ownership claim.' };
    if (proofDescription.trim().length < 10) {
      return { ok: false, error: 'Please provide at least 10 characters describing identifying marks or details.' };
    }

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.from('item_claims').insert({
        item_id: itemId,
        claimant_id: currentUser.id,
        proof_description: proofDescription.trim(),
      });
      if (error) return { ok: false, error: error.message };
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    const item = demoState.lostFoundItems.find((i) => i.id === itemId);
    if (!item) return { ok: false, error: 'Item not found.' };
    if (demoState.claims.some((c) => c.itemId === itemId && c.claimantId === currentUser.id)) {
      return { ok: false, error: 'You have already submitted an ownership claim for this item.' };
    }

    const claim: ItemClaim = {
      id: `clm-${Date.now()}`,
      itemId,
      itemName: item.itemName,
      claimantId: currentUser.id,
      claimantName: currentUser.fullName,
      proofDescription: proofDescription.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    setDemoState((prev) => ({
      ...prev,
      claims: [claim, ...prev.claims],
      lostFoundItems: prev.lostFoundItems.map((i) =>
        i.id === itemId && i.status === 'open' ? { ...i, status: 'claim_pending' } : i
      ),
    }));
    return { ok: true };
  };

  const moderateLostFound: AppContextValue['moderateLostFound'] = async (itemId, status) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.from('lost_found_items').update({ status }).eq('id', itemId);
      if (error) return { ok: false, error: error.message };
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      lostFoundItems: prev.lostFoundItems.map((i) => (i.id === itemId ? { ...i, status } : i)),
      auditLogs: [
        appendDemoAudit(currentUser, `LOST_FOUND_${status.toUpperCase()}`, 'lost_found_items', itemId, `Updated lost & found item to ${status}.`),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const verifyItemClaim: AppContextValue['verifyItemClaim'] = async (claimId, decision) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('item_claims')
        .update({ status: decision, verified_by: currentUser.id })
        .eq('id', claimId);
      if (error) return { ok: false, error: error.message };
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    const claim = demoState.claims.find((c) => c.id === claimId);
    setDemoState((prev) => ({
      ...prev,
      claims: prev.claims.map((c) => (c.id === claimId ? { ...c, status: decision } : c)),
      lostFoundItems:
        decision === 'verified' && claim
          ? prev.lostFoundItems.map((i) =>
              i.id === claim.itemId ? { ...i, status: 'resolved' } : i
            )
          : prev.lostFoundItems,
      auditLogs: [
        appendDemoAudit(currentUser, `CLAIM_${decision.toUpperCase()}`, 'item_claims', claimId, `Ownership claim ${decision}.`),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  // --------------------------------------------------------------------------
  // Support — General Concerns & Safe Campus Demonstration
  // --------------------------------------------------------------------------
  const submitGrievance: AppContextValue['submitGrievance'] = async (input) => {
    if (!currentUser && !input.isAnonymous) {
      return { ok: false, error: 'Please sign in for confidential named submissions, or choose Anonymous.' };
    }
    if (!input.category || input.subject.trim().length < 4 || input.description.trim().length < 10) {
      return { ok: false, error: 'Please select a category and enter a clear subject and description.' };
    }

    const assignedOffice =
      input.assignedOffice?.trim() || getDefaultOfficeForConcernCategory(input.category);
    const trackingToken = generateTrackingToken('RAC');
    const trackingTokenHash = await hashTrackingToken(trackingToken);

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.from('grievances').insert({
        category: input.category,
        subject: input.subject.trim(),
        description: input.description.trim(),
        location: (input.location || '').trim(),
        assigned_office: assignedOffice,
        is_anonymous: input.isAnonymous,
        submitted_by: input.isAnonymous ? null : currentUser?.id ?? null,
        tracking_token_hash: trackingTokenHash,
        is_demonstration: false,
      });
      if (error) return { ok: false, error: error.message };
      await refreshSupabaseData(currentUser?.id ?? null);
      return { ok: true, data: { trackingToken, assignedOffice } };
    }

    const record: Grievance = {
      id: `grv-${Date.now()}`,
      category: input.category,
      subject: input.subject.trim(),
      description: input.description.trim(),
      location: (input.location || '').trim(),
      assignedOffice,
      assignedTo: null,
      isAnonymous: input.isAnonymous,
      submittedBy: input.isAnonymous ? null : currentUser?.id ?? null,
      trackingTokenHash,
      status: 'submitted',
      isDemonstration: false,
      updates: [
        {
          id: `gu-${Date.now()}`,
          status: 'submitted',
          note: `Concern submitted and routed to ${assignedOffice}.`,
          createdAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };

    setDemoState((prev) => ({
      ...prev,
      grievances: [record, ...prev.grievances],
    }));
    return { ok: true, data: { trackingToken, assignedOffice } };
  };

  const lookupGrievanceByToken: AppContextValue['lookupGrievanceByToken'] = async (token) => {
    const cleaned = token.trim();
    if (!cleaned) return { ok: false, error: 'Enter a tracking token to check report progress.' };
    const hash = await hashTrackingToken(cleaned);

    if (backendMode === 'supabase' && supabase) {
      const { data, error } = await supabase.rpc('lookup_grievance_by_token_hash', {
        p_token_hash: hash,
      });
      if (error) return { ok: false, error: error.message };
      if (!data) return { ok: false, error: 'No concern report matched that tracking token.' };
      return {
        ok: true,
        data: {
          id: data.id,
          category: data.category,
          subject: data.subject,
          description: '',
          location: data.location || '',
          assignedOffice: data.assigned_office || getDefaultOfficeForConcernCategory(data.category),
          assignedTo: null,
          isAnonymous: data.is_anonymous,
          submittedBy: null,
          trackingTokenHash: hash,
          status: data.status,
          isDemonstration: false,
          updates: (data.updates || []).map((u: Record<string, string>) => ({
            id: u.id,
            status: u.status as ReportStatus,
            note: u.note,
            createdAt: u.created_at,
          })),
          createdAt: data.created_at,
        },
      };
    }

    const found = demoState.grievances.find((g) => g.trackingTokenHash === hash);
    if (!found) return { ok: false, error: 'No concern report matched that tracking token.' };
    return { ok: true, data: found };
  };

  const updateGrievanceStatus: AppContextValue['updateGrievanceStatus'] = async (
    grievanceId,
    status,
    note,
    assignedOffice
  ) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    const list = backendMode === 'supabase' ? supaGrievances : demoState.grievances;
    const existing = list.find((g) => g.id === grievanceId);
    if (existing && !isValidGrievanceStatusTransition(existing.status, status)) {
      return {
        ok: false,
        error: `Cannot move a ${existing.status.replace('_', ' ')} concern back to ${status.replace('_', ' ')}.`,
      };
    }

    const nextOffice = assignedOffice?.trim() || existing?.assignedOffice || 'College Administrative Office';
    const noteText =
      note.trim() ||
      (existing && existing.assignedOffice !== nextOffice && existing.status === status
        ? `Assigned responsibility to ${nextOffice}.`
        : `Status updated to ${status.replace('_', ' ')}.`);

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('grievances')
        .update({ status, assigned_office: nextOffice })
        .eq('id', grievanceId);
      if (error) return { ok: false, error: error.message };
      const { error: updErr } = await supabase.from('grievance_updates').insert({
        grievance_id: grievanceId,
        status,
        note: noteText,
        updated_by: currentUser.id,
      });
      if (updErr) return { ok: false, error: updErr.message };
      await supabase.from('audit_logs').insert({
        actor_id: currentUser.id,
        action: `CONCERN_${status.toUpperCase()}`,
        entity_type: 'grievances',
        entity_id: grievanceId,
        details: { status, assigned_office: nextOffice },
      });
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      grievances: prev.grievances.map((g) =>
        g.id === grievanceId
          ? {
              ...g,
              status,
              assignedOffice: nextOffice,
              updates: [
                ...g.updates,
                {
                  id: `gu-${Date.now()}`,
                  status,
                  note: noteText,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : g
      ),
      auditLogs: [
        appendDemoAudit(
          currentUser,
          `CONCERN_${status.toUpperCase()}`,
          'grievances',
          grievanceId,
          `Updated concern (${nextOffice}) to ${status}.`
        ),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const submitSafetyReport: AppContextValue['submitSafetyReport'] = async (input) => {
    if (input.summary.trim().length < 10) {
      return { ok: false, error: 'Please describe the concern (at least 10 characters).' };
    }
    const trackingToken = generateTrackingToken('SAFE');
    const trackingTokenHash = await hashTrackingToken(trackingToken);

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.from('safety_reports').insert({
        incident_type: input.incidentType,
        summary: input.summary.trim(),
        location: input.location.trim(),
        incident_date: input.incidentDate || null,
        is_anonymous: input.isAnonymous,
        submitted_by: input.isAnonymous ? null : currentUser?.id ?? null,
        tracking_token_hash: trackingTokenHash,
        is_demonstration: true,
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true, data: { trackingToken } };
    }

    const report: SafetyReport = {
      id: `safe-${Date.now()}`,
      incidentType: input.incidentType,
      summary: input.summary.trim(),
      location: input.location.trim(),
      incidentDate: input.incidentDate,
      isAnonymous: input.isAnonymous,
      submittedBy: input.isAnonymous ? null : currentUser?.id ?? null,
      trackingTokenHash,
      status: 'submitted',
      isDemonstration: true,
      updates: [
        {
          id: `su-${Date.now()}`,
          status: 'submitted',
          note: 'Intake logged for Designated Welfare Officer review.',
          createdAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    };

    setDemoState((prev) => ({
      ...prev,
      safetyReports: [report, ...prev.safetyReports],
    }));
    return { ok: true, data: { trackingToken } };
  };

  const lookupSafetyReportByToken: AppContextValue['lookupSafetyReportByToken'] = async (token) => {
    const cleaned = token.trim();
    if (!cleaned) return { ok: false, error: 'Enter a safety tracking token.' };
    const hash = await hashTrackingToken(cleaned);

    if (backendMode === 'supabase' && supabase) {
      const { data, error } = await supabase.rpc('lookup_safety_report_by_token_hash', {
        p_token_hash: hash,
      });
      if (error) return { ok: false, error: error.message };
      if (!data) return { ok: false, error: 'No Safe Campus report matched that token.' };
      return {
        ok: true,
        data: {
          id: data.id,
          incidentType: data.incident_type,
          summary: '',
          location: '',
          incidentDate: '',
          isAnonymous: true,
          submittedBy: null,
          trackingTokenHash: hash,
          status: data.status,
          isDemonstration: data.is_demonstration,
          updates: (data.updates || []).map((u: Record<string, string>) => ({
            id: u.id,
            status: u.status as ReportStatus,
            note: u.note,
            createdAt: u.created_at,
          })),
          internalNotes: [],
          createdAt: data.created_at,
        },
      };
    }

    const found = demoState.safetyReports.find((r) => r.trackingTokenHash === hash);
    if (!found) return { ok: false, error: 'No Safe Campus report matched that token.' };
    return { ok: true, data: sanitizeSafetyReportForTracking(found) };
  };

  const updateSafetyReportStatus: AppContextValue['updateSafetyReportStatus'] = async (
    reportId,
    status,
    note,
    internalNote
  ) => {
    if (!currentUser || !currentUser.roles.includes('welfare_officer')) {
      return { ok: false, error: 'Designated Welfare Officer authorization required.' };
    }

    const list = backendMode === 'supabase' ? supaSafetyReports : demoState.safetyReports;
    const existing = list.find((r) => r.id === reportId);
    if (existing && !isValidGrievanceStatusTransition(existing.status, status)) {
      return {
        ok: false,
        error: `Cannot move a ${formatReportStatusLabel(existing.status)} case to ${formatReportStatusLabel(status)}.`,
      };
    }

    const studentVisibleNote =
      note.trim() || `Case status updated to ${formatReportStatusLabel(status)}.`;
    const trimmedInternal = (internalNote || '').trim();

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('safety_reports')
        .update({ status })
        .eq('id', reportId);
      if (error) return { ok: false, error: error.message };

      const { error: updErr } = await supabase.from('safety_report_updates').insert({
        report_id: reportId,
        status,
        note: studentVisibleNote,
        updated_by: currentUser.id,
      });
      if (updErr) {
        await refreshSupabaseData(currentUser.id);
        return { ok: false, error: updErr.message };
      }

      if (trimmedInternal) {
        const { error: intErr } = await supabase
          .from('safety_report_internal_notes')
          .insert({
            report_id: reportId,
            note: trimmedInternal,
            author_id: currentUser.id,
          });
        if (intErr) {
          await refreshSupabaseData(currentUser.id);
          return {
            ok: false,
            error: `Status updated, but private internal note could not be saved: ${intErr.message}`,
          };
        }
      }

      await supabase.from('audit_logs').insert({
        actor_id: currentUser.id,
        action: `WELFARE_CASE_${status.toUpperCase()}`,
        entity_type: 'safety_reports',
        entity_id: reportId,
        details: { status },
      });

      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    const nowIso = new Date().toISOString();
    setDemoState((prev) => ({
      ...prev,
      safetyReports: prev.safetyReports.map((r) =>
        r.id === reportId
          ? {
              ...r,
              status,
              updates: [
                ...r.updates,
                {
                  id: `su-${Date.now()}`,
                  status,
                  note: studentVisibleNote,
                  createdAt: nowIso,
                },
              ],
              internalNotes: trimmedInternal
                ? [
                    ...(r.internalNotes || []),
                    {
                      id: `in-${Date.now()}`,
                      reportId,
                      note: trimmedInternal,
                      authorId: currentUser.id,
                      authorName: currentUser.fullName,
                      createdAt: nowIso,
                    },
                  ]
                : r.internalNotes || [],
            }
          : r
      ),
      auditLogs: [
        appendDemoAudit(
          currentUser,
          `WELFARE_CASE_${status.toUpperCase()}`,
          'safety_reports',
          reportId,
          `Welfare officer updated case status to ${formatReportStatusLabel(status)}.`
        ),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const addSafetyReportInternalNote: AppContextValue['addSafetyReportInternalNote'] = async (
    reportId,
    note
  ) => {
    if (!currentUser || !currentUser.roles.includes('welfare_officer')) {
      return { ok: false, error: 'Designated Welfare Officer authorization required.' };
    }
    const clean = note.trim();
    if (!clean) {
      return { ok: false, error: 'Please enter an internal note before saving.' };
    }

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.from('safety_report_internal_notes').insert({
        report_id: reportId,
        note: clean,
        author_id: currentUser.id,
      });
      if (error) {
        const code = error.code || '';
        const msg = (error.message || '').toLowerCase();
        if (
          code === '42P01' ||
          code === 'PGRST205' ||
          msg.includes('does not exist') ||
          msg.includes('schema cache')
        ) {
          setInternalNotesSchemaReady(false);
          return {
            ok: false,
            error:
              'Private internal notes require applying the 003 internal notes database migration in Supabase SQL Editor.',
          };
        }
        return { ok: false, error: error.message };
      }
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    const nowIso = new Date().toISOString();
    setDemoState((prev) => ({
      ...prev,
      safetyReports: prev.safetyReports.map((r) =>
        r.id === reportId
          ? {
              ...r,
              internalNotes: [
                ...(r.internalNotes || []),
                {
                  id: `in-${Date.now()}`,
                  reportId,
                  note: clean,
                  authorId: currentUser.id,
                  authorName: currentUser.fullName,
                  createdAt: nowIso,
                },
              ],
            }
          : r
      ),
    }));
    return { ok: true };
  };

  // --------------------------------------------------------------------------
  // Admin Management Operations
  // --------------------------------------------------------------------------
  const toggleFacultyVerification: AppContextValue['toggleFacultyVerification'] = async (profileId, verified) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({ is_verified_faculty: verified })
        .eq('id', profileId);
      if (error) return { ok: false, error: error.message };
      if (verified) {
        const { error: roleErr } = await supabase
          .from('user_roles')
          .upsert(
            { user_id: profileId, role: 'faculty', granted_by: currentUser.id },
            { onConflict: 'user_id,role' }
          );
        if (roleErr) return { ok: false, error: roleErr.message };
      } else {
        await supabase
          .from('user_roles')
          .delete()
          .eq('user_id', profileId)
          .eq('role', 'faculty');
        const targetRoles = supaProfiles.find((p) => p.id === profileId)?.roles.filter((r) => r !== 'faculty') || [];
        if (targetRoles.length === 0) {
          await supabase
            .from('user_roles')
            .upsert(
              { user_id: profileId, role: 'student', granted_by: currentUser.id },
              { onConflict: 'user_id,role' }
            );
        }
      }
      await supabase.from('audit_logs').insert({
        actor_id: currentUser.id,
        action: verified ? 'VERIFIED_FACULTY' : 'REVOKED_FACULTY',
        entity_type: 'profiles',
        entity_id: profileId,
        details: { verified },
      });
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((acc) => {
        if (acc.id !== profileId) return acc;
        const nextRoles: UserRole[] = verified
          ? Array.from(new Set([...acc.profile.roles, 'faculty' as UserRole]))
          : acc.profile.roles.filter((r) => r !== 'faculty');
        return {
          ...acc,
          profile: {
            ...acc.profile,
            isVerifiedFaculty: verified,
            roles: nextRoles.length ? nextRoles : ['student'],
          },
        };
      }),
      auditLogs: [
        appendDemoAudit(currentUser, verified ? 'VERIFIED_FACULTY' : 'REVOKED_FACULTY', 'profiles', profileId, `${verified ? 'Verified' : 'Revoked'} faculty badge.`),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const createSupportContact: AppContextValue['createSupportContact'] = async (input) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    if (!input.title.trim()) {
      return { ok: false, error: 'Contact title is required.' };
    }
    const cleanPhone = input.phone?.trim() || null;
    const cleanEmail = input.email?.trim() || null;
    const configured = Boolean(cleanPhone || cleanEmail);

    if (backendMode === 'supabase' && supabase) {
      const nextSort = supaContacts.length + 1;
      const { error } = await supabase.from('support_contacts').insert({
        group_key: input.groupKey,
        title: input.title.trim(),
        role_label: input.roleLabel.trim(),
        phone: cleanPhone,
        email: cleanEmail,
        availability: input.availability.trim(),
        sort_order: nextSort,
        is_configured: configured,
      });
      if (error) return { ok: false, error: error.message };
      await supabase.from('audit_logs').insert({
        actor_id: currentUser.id,
        action: 'CREATED_SUPPORT_CONTACT',
        entity_type: 'support_contacts',
        entity_id: input.title.trim(),
        details: { group_key: input.groupKey },
      });
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    const created: SupportContact = {
      id: `ct-${Date.now()}`,
      groupKey: input.groupKey,
      title: input.title.trim(),
      roleLabel: input.roleLabel.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      availability: input.availability.trim(),
      sortOrder: demoState.contacts.length + 1,
      isConfigured: configured,
    };
    setDemoState((prev) => ({
      ...prev,
      contacts: [...prev.contacts, created],
      auditLogs: [
        appendDemoAudit(currentUser, 'CREATED_SUPPORT_CONTACT', 'support_contacts', created.id, `Added directory entry "${created.title}".`),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const updateSupportContact: AppContextValue['updateSupportContact'] = async (contactId, patch) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    const cleanPhone = patch.phone?.trim() || null;
    const cleanEmail = patch.email?.trim() || null;
    const configured = Boolean(cleanPhone || cleanEmail);
    if (backendMode === 'supabase' && supabase) {
      const updatePayload: Record<string, unknown> = {
        phone: cleanPhone,
        email: cleanEmail,
        availability: patch.availability ?? '',
        is_configured: configured,
      };
      if (patch.title !== undefined) updatePayload.title = patch.title.trim();
      if (patch.roleLabel !== undefined) updatePayload.role_label = patch.roleLabel.trim();
      if (patch.groupKey !== undefined) updatePayload.group_key = patch.groupKey;

      const { error } = await supabase
        .from('support_contacts')
        .update(updatePayload)
        .eq('id', contactId);
      if (error) return { ok: false, error: error.message };
      await supabase.from('audit_logs').insert({
        actor_id: currentUser.id,
        action: 'UPDATED_SUPPORT_CONTACT',
        entity_type: 'support_contacts',
        entity_id: contactId,
        details: { configured },
      });
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) =>
        c.id === contactId
          ? {
              ...c,
              ...patch,
              phone: cleanPhone,
              email: cleanEmail,
              isConfigured: configured,
            }
          : c
      ),
      auditLogs: [
        appendDemoAudit(currentUser, 'UPDATED_SUPPORT_CONTACT', 'support_contacts', contactId, 'Updated institutional support contact details.'),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const deleteSupportContact: AppContextValue['deleteSupportContact'] = async (contactId) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase.from('support_contacts').delete().eq('id', contactId);
      if (error) return { ok: false, error: error.message };
      await supabase.from('audit_logs').insert({
        actor_id: currentUser.id,
        action: 'DELETED_SUPPORT_CONTACT',
        entity_type: 'support_contacts',
        entity_id: contactId,
        details: {},
      });
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      contacts: prev.contacts.filter((c) => c.id !== contactId),
      auditLogs: [
        appendDemoAudit(currentUser, 'DELETED_SUPPORT_CONTACT', 'support_contacts', contactId, 'Removed support directory entry.'),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const addDepartmentSubject: AppContextValue['addDepartmentSubject'] = async (departmentId, subject) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    const clean = subject.trim();
    if (!clean) return { ok: false, error: 'Subject name is required.' };

    if (backendMode === 'supabase' && supabase) {
      const dept = supaDepartments.find((d) => d.id === departmentId);
      if (!dept) return { ok: false, error: 'Department not found.' };
      const nextSubjects = Array.from(new Set([...dept.subjects, clean]));
      const { error } = await supabase
        .from('departments')
        .update({ subjects: nextSubjects })
        .eq('id', departmentId);
      if (error) return { ok: false, error: error.message };
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      departments: prev.departments.map((d) =>
        d.id === departmentId
          ? { ...d, subjects: Array.from(new Set([...d.subjects, clean])) }
          : d
      ),
      auditLogs: [
        appendDemoAudit(currentUser, 'ADDED_SUBJECT', 'departments', departmentId, `Added subject "${clean}".`),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const createDepartment: AppContextValue['createDepartment'] = async (code, name) => {
    if (!currentUser || !currentUser.roles.includes('admin')) {
      return { ok: false, error: 'Administrator authorization required.' };
    }
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();
    if (!cleanCode || !cleanName) return { ok: false, error: 'Department code and name are required.' };

    if (backendMode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('departments')
        .insert({ code: cleanCode, name: cleanName, subjects: [] });
      if (error) return { ok: false, error: error.message };
      await refreshSupabaseData(currentUser.id);
      return { ok: true };
    }

    setDemoState((prev) => ({
      ...prev,
      departments: [
        ...prev.departments,
        { id: `dept-${Date.now()}`, code: cleanCode, name: cleanName, subjects: [] },
      ],
      auditLogs: [
        appendDemoAudit(currentUser, 'CREATED_DEPARTMENT', 'departments', cleanCode, `Created department ${cleanName} (${cleanCode}).`),
        ...prev.auditLogs,
      ],
    }));
    return { ok: true };
  };

  const resetDemoFixtures = () => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    setDemoState({
      accounts: DEMO_ACCOUNTS,
      departments: DEMO_DEPARTMENTS,
      resources: DEMO_RESOURCES,
      donations: DEMO_BOOK_DONATIONS,
      reservations: DEMO_RESERVATIONS,
      lostFoundItems: DEMO_LOST_FOUND,
      claims: DEMO_ITEM_CLAIMS,
      grievances: DEMO_GRIEVANCES,
      safetyReports: DEMO_SAFETY_REPORTS,
      contacts: DEMO_SUPPORT_CONTACTS,
      auditLogs: DEMO_AUDIT_LOGS,
    });
  };

  const value: AppContextValue = {
    backendMode,
    loading,
    connectionError,
    authError,
    clearAuthError,
    internalNotesSchemaReady,
    currentUser,
    preferences,
    departments: backendMode === 'supabase' ? supaDepartments : demoState.departments,
    profiles: backendMode === 'supabase' ? supaProfiles : demoState.accounts.map((a) => a.profile),
    resources: backendMode === 'supabase' ? supaResources : demoState.resources,
    donations: backendMode === 'supabase' ? supaDonations : demoState.donations,
    reservations: backendMode === 'supabase' ? supaReservations : demoState.reservations,
    lostFoundItems: backendMode === 'supabase' ? supaLostFound : demoState.lostFoundItems,
    claims: backendMode === 'supabase' ? supaClaims : demoState.claims,
    grievances: backendMode === 'supabase' ? supaGrievances : demoState.grievances,
    safetyReports: backendMode === 'supabase' ? supaSafetyReports : demoState.safetyReports,
    contacts: backendMode === 'supabase' ? supaContacts : demoState.contacts,
    auditLogs: backendMode === 'supabase' ? supaAuditLogs : demoState.auditLogs,
    isPasswordRecovery,
    signIn,
    signOut,
    requestPasswordRecovery,
    completePasswordRecovery,
    updateOwnProfile,
    changePassword,
    updatePreferences,
    uploadAcademicResource,
    getResourceFileUrl,
    moderateResource,
    donateBook,
    reserveBook,
    moderateBookDonation,
    getCommonsImageUrl,
    reportLostFound,
    submitItemClaim,
    moderateLostFound,
    verifyItemClaim,
    submitGrievance,
    lookupGrievanceByToken,
    updateGrievanceStatus,
    submitSafetyReport,
    lookupSafetyReportByToken,
    updateSafetyReportStatus,
    addSafetyReportInternalNote,
    toggleFacultyVerification,
    createSupportContact,
    updateSupportContact,
    deleteSupportContact,
    addDepartmentSubject,
    createDepartment,
    resetDemoFixtures,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
