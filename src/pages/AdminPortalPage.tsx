import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Database,
  FileCheck,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  PhoneCall,
  Plus,
  Settings,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { FileUploadField } from '../components/FileUploadField';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useApp } from '../context/AppContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { UserRole, ReportStatus, ResourceType, SupportContactGroup } from '../types/domain';
import { formatBytes } from '../utils/security';
import {
  type AdminSection,
  canAccessGeneralAdminPortal,
  formatReportStatusLabel,
  isValidGrievanceStatusTransition,
  resolveAdminSection,
  RESPONSIBLE_OFFICES,
} from '../utils/workflows';

type ApprovalsTab = 'vault' | 'publish' | 'books' | 'lostfound';
type ManagementTab = 'faculty' | 'contacts' | 'departments' | 'storage';

const formatRoleLabel = (role: UserRole): string => {
  switch (role) {
    case 'admin':
      return 'Administrator';
    case 'welfare_officer':
      return 'Welfare Officer';
    case 'faculty':
      return 'Faculty';
    case 'student':
    default:
      return 'Student';
  }
};

const formatModerationStatus = (status: string): string => {
  switch (status) {
    case 'pending_approval':
    case 'pending':
      return 'Pending';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'removed':
      return 'Removed';
    case 'available':
      return 'Available';
    case 'reserved':
      return 'Reserved';
    case 'collected':
      return 'Collected';
    case 'verified':
      return 'Verified';
    case 'open':
      return 'Open';
    case 'under_review':
      return 'Under Review';
    case 'resolved':
      return 'Resolved';
    default:
      return status.replace(/_/g, ' ');
  }
};

const CONTACT_GROUP_OPTIONS: { value: SupportContactGroup; label: string }[] = [
  { value: 'college_office', label: 'College Office' },
  { value: 'anti_ragging', label: 'Anti-Ragging Committee' },
  { value: 'welfare_officers', label: 'Student Welfare Officers' },
  { value: 'counsellors', label: 'Counselling & Well-Being' },
  { value: 'department_contacts', label: 'Department Coordinators' },
  { value: 'external_helplines', label: 'Verified External Helplines' },
];

export const AdminPortalPage: React.FC = () => {
  const { section: routeSectionParam } = useParams<{ section?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const isOnline = useOnlineStatus();

  const {
    backendMode,
    currentUser,
    preferences,
    departments,
    profiles,
    resources,
    donations,
    reservations,
    lostFoundItems,
    claims,
    grievances,
    contacts,
    auditLogs,
    signOut,
    updateOwnProfile,
    changePassword,
    updatePreferences,
    moderateResource,
    uploadAcademicResource,
    moderateBookDonation,
    moderateLostFound,
    verifyItemClaim,
    updateGrievanceStatus,
    toggleFacultyVerification,
    createSupportContact,
    updateSupportContact,
    deleteSupportContact,
    addDepartmentSubject,
    createDepartment,
  } = useApp();

  const activeSection: AdminSection = resolveAdminSection(routeSectionParam);

  const initialApprovalsTab = ((): ApprovalsTab => {
    const q = searchParams.get('tab');
    if (q === 'publish' || q === 'books' || q === 'lostfound' || q === 'vault') return q;
    return 'vault';
  })();
  const initialManagementTab = ((): ManagementTab => {
    const q = searchParams.get('sub');
    if (q === 'contacts' || q === 'departments' || q === 'storage' || q === 'faculty') return q;
    return 'faculty';
  })();

  const [approvalsTab, setApprovalsTab] = useState<ApprovalsTab>(initialApprovalsTab);
  const [managementTab, setManagementTab] = useState<ManagementTab>(initialManagementTab);
  const [reportFilter, setReportFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const qTab = searchParams.get('tab');
    if (qTab === 'publish' || qTab === 'books' || qTab === 'lostfound' || qTab === 'vault') {
      setApprovalsTab(qTab);
    }
    const qSub = searchParams.get('sub');
    if (qSub === 'contacts' || qSub === 'departments' || qSub === 'storage' || qSub === 'faculty') {
      setManagementTab(qSub);
    }
  }, [searchParams]);

  // Official upload state
  const [offTitle, setOffTitle] = useState('');
  const [offDept, setOffDept] = useState(departments[0]?.id || '');
  const [offSubject, setOffSubject] = useState(departments[0]?.subjects[0] || '');
  const [offType, setOffType] = useState<ResourceType>('Authorized Document');
  const [offFile, setOffFile] = useState<File | null>(null);
  const [offUploading, setOffUploading] = useState(false);
  const [offProgress, setOffProgress] = useState<number | null>(null);
  const [offErrors, setOffErrors] = useState<{ title?: string; file?: string }>({});

  useEffect(() => {
    if (!offDept && departments[0]) {
      setOffDept(departments[0].id);
      setOffSubject(departments[0].subjects[0] || '');
    }
  }, [departments, offDept]);

  // Grievance detail & management state
  const [selectedGrievanceId, setSelectedGrievanceId] = useState<string | null>(null);
  const [grvNotes, setGrvNotes] = useState<Record<string, string>>({});
  const [grvOffices, setGrvOffices] = useState<Record<string, string>>({});
  const [grvSavingId, setGrvSavingId] = useState<string | null>(null);

  // Contact Add / Edit / Remove state
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContactGroup, setNewContactGroup] = useState<SupportContactGroup>('college_office');
  const [newContactTitle, setNewContactTitle] = useState('');
  const [newContactRole, setNewContactRole] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newContactAvail, setNewContactAvail] = useState('');
  const [newContactError, setNewContactError] = useState<string | null>(null);

  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [cTitle, setCTitle] = useState('');
  const [cRole, setCRole] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cAvail, setCAvail] = useState('');

  // Department config
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptName, setNewDeptName] = useState('');
  const [deptFormError, setDeptFormError] = useState<string | null>(null);
  const [newSubjectMap, setNewSubjectMap] = useState<Record<string, string>>({});

  // Admin Profile & Password state
  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [deptId, setDeptId] = useState(currentUser?.departmentId || '');
  const [designation, setDesignation] = useState(currentUser?.facultyDesignation || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passSaving, setPassSaving] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.fullName);
      setDeptId(currentUser.departmentId || '');
      setDesignation(currentUser.facultyDesignation || '');
    }
  }, [currentUser]);

  if (!currentUser || !canAccessGeneralAdminPortal(currentUser.roles)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4 py-12 text-center">
        <div className="w-full max-w-md space-y-4 border-y border-[#E5E7EB] py-8">
          <Lock className="mx-auto h-9 w-9 text-[#94701E]" />
          <h1 className="font-serif text-2xl font-semibold text-[#102340]">
            Authorization Required
          </h1>
          <p className="text-sm text-[#697586]">
            Only authorized college administrators may open this workspace.
          </p>
          <div className="pt-2">
            <Link
              to="/admin-login"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-[#102340] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B1930] sm:w-auto"
            >
              Institutional Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingResourcesCount = resources.filter((r) => r.status === 'pending_approval').length;
  const approvedResourcesCount = resources.filter((r) => r.status === 'approved').length;
  const pendingBooksCount = donations.filter((d) => d.status === 'pending_approval').length;
  const availableBooksCount = donations.filter((d) => d.status === 'available').length;
  const pendingClaimsCount = claims.filter((c) => c.status === 'pending').length;
  const openConcernsCount = grievances.filter((g) => g.status !== 'resolved').length;
  const totalApprovalsCount = pendingResourcesCount + pendingBooksCount + pendingClaimsCount;

  const totalVaultBytes = resources.reduce((acc, r) => acc + (r.fileSizeBytes || 0), 0);
  const commonsImageCount =
    donations.filter((d) => Boolean(d.photoPath)).length +
    lostFoundItems.filter((i) => Boolean(i.photoPath)).length;

  const filteredGrievances = grievances.filter((g) => {
    if (reportFilter === 'open') return g.status !== 'resolved';
    if (reportFilter === 'resolved') return g.status === 'resolved';
    return true;
  });

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusNotice({ type, text });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/admin-login', { replace: true });
  };

  const handleOfficialUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (offUploading) return;
    setStatusNotice(null);

    const errs: { title?: string; file?: string } = {};
    if (offTitle.trim().length < 3) {
      errs.title = 'Please enter a document title (at least 3 characters).';
    }
    if (!offFile) {
      errs.file = 'Please attach an official PDF document (.pdf).';
    }
    if (Object.keys(errs).length > 0 || !offFile) {
      setOffErrors(errs);
      return;
    }
    setOffErrors({});

    setOffUploading(true);
    setOffProgress(20);
    const res = await uploadAcademicResource({
      title: offTitle,
      description: 'Official institutional resource published by College Administration.',
      departmentId: offDept || departments[0]?.id || '',
      academicYear: 'First Year',
      semester: 'Semester 1',
      subject: offSubject || 'General',
      resourceType: offType,
      file: offFile,
      onProgress: (pct) => setOffProgress(pct),
    });
    setOffUploading(false);
    setOffProgress(null);

    if (res.ok) {
      setOffTitle('');
      setOffFile(null);
      notify('ok', 'Official resource published to Academic Resources.');
    } else {
      notify('err', res.error || 'Failed to publish official resource.');
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewContactError(null);
    if (!newContactTitle.trim()) {
      setNewContactError('Please enter an office or contact title.');
      return;
    }
    if (newContactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newContactEmail.trim())) {
      setNewContactError('Please enter a valid email address or leave email blank.');
      return;
    }
    const res = await createSupportContact({
      groupKey: newContactGroup,
      title: newContactTitle,
      roleLabel: newContactRole,
      phone: newContactPhone || null,
      email: newContactEmail || null,
      availability: newContactAvail,
    });
    if (!res.ok) {
      setNewContactError(res.error || 'Unable to add contact.');
      return;
    }
    setNewContactTitle('');
    setNewContactRole('');
    setNewContactPhone('');
    setNewContactEmail('');
    setNewContactAvail('');
    setShowAddContact(false);
    notify('ok', 'Support directory entry added.');
  };

  const handleConcernUpdate = async (
    grievanceId: string,
    targetStatus: ReportStatus,
    fallbackOffice: string
  ) => {
    if (grvSavingId) return;
    setGrvSavingId(grievanceId);
    const nextOffice = grvOffices[grievanceId] || fallbackOffice;
    const note = grvNotes[grievanceId] || '';
    const res = await updateGrievanceStatus(grievanceId, targetStatus, note, nextOffice);
    setGrvSavingId(null);
    if (!res.ok) {
      notify('err', res.error || 'Unable to update concern.');
      return;
    }
    setGrvNotes((m) => ({ ...m, [grievanceId]: '' }));
    notify('ok', `Concern updated (${formatReportStatusLabel(targetStatus)}).`);
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileSaving) return;
    setProfileMsg(null);
    if (!fullName.trim()) {
      setProfileMsg({ type: 'err', text: 'Please enter your display name.' });
      return;
    }
    setProfileSaving(true);
    const res = await updateOwnProfile({
      fullName,
      departmentId: deptId || null,
      academicYear: currentUser.academicYear ?? null,
      facultyDesignation: designation || null,
    });
    setProfileSaving(false);
    setProfileMsg(
      res.ok
        ? { type: 'ok', text: 'Administrative profile updated.' }
        : { type: 'err', text: res.error || 'Unable to update profile.' }
    );
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passSaving) return;
    setPassMsg(null);
    if (backendMode !== 'supabase' && !currPass) {
      setPassMsg({ type: 'err', text: 'Please enter your current password.' });
      return;
    }
    if (newPass.length < 8) {
      setPassMsg({ type: 'err', text: 'New password must be at least 8 characters long.' });
      return;
    }
    setPassSaving(true);
    const res = await changePassword(currPass, newPass);
    setPassSaving(false);
    if (res.ok) {
      setCurrPass('');
      setNewPass('');
      setPassMsg({ type: 'ok', text: 'Password updated successfully.' });
    } else {
      setPassMsg({ type: 'err', text: res.error || 'Unable to change password.' });
    }
  };

  const adminNavItems: {
    id: AdminSection;
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    end?: boolean;
    badge?: number;
  }[] = [
    { id: 'overview', to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    {
      id: 'approvals',
      to: '/admin/approvals',
      label: 'Approvals',
      icon: FileCheck,
      badge: totalApprovalsCount > 0 ? totalApprovalsCount : undefined,
    },
    {
      id: 'reports',
      to: '/admin/reports',
      label: 'Concerns',
      icon: MessageSquare,
      badge: openConcernsCount > 0 ? openConcernsCount : undefined,
    },
    { id: 'management', to: '/admin/management', label: 'Directory', icon: SlidersHorizontal },
    { id: 'profile', to: '/admin/profile', label: 'Profile', icon: User },
  ];

  const sectionTitleMap: Record<AdminSection, { eyebrow: string; title: string }> = {
    overview: { eyebrow: 'College Office', title: 'Administration' },
    approvals: { eyebrow: 'Academic Resources & Commons', title: 'Approvals & Publishing' },
    reports: { eyebrow: 'College Office', title: 'Student Concerns' },
    management: { eyebrow: 'College Office', title: 'Directory & Records' },
    profile: { eyebrow: 'Institutional Account', title: 'Profile' },
  };

  const initials = (currentUser.fullName || 'CA')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-white text-[#202938] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Administration workspace navigation"
        className="hidden md:flex md:w-60 lg:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-[#E5E7EB] bg-white z-30"
      >
        <div className="border-b border-[#E5E7EB] px-5 py-5">
          <p className="font-serif text-xl font-semibold tracking-tight text-[#102340]">
            RAC Ally
          </p>
          <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#94701E]">
            Administration
          </p>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[42px] items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#102340] text-white'
                      : 'text-[#697586] hover:bg-[#F7F8FA] hover:text-[#102340]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#C8A95B]' : 'text-[#697586]'}`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={`tabular-nums text-xs font-semibold ${
                          isActive ? 'text-[#C8A95B]' : 'text-[#94701E]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[#E5E7EB] p-4 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C8A95B] bg-[#102340] font-serif text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#102340]">
                {currentUser.fullName}
              </p>
              <p className="truncate text-[11px] text-[#697586]">Administrator</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#102340] transition-colors hover:border-[#102340]"
          >
            <LogOut className="h-3.5 w-3.5 text-[#94701E]" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col md:pl-60 lg:pl-64">
        {/* Institutional Top Bar */}
        <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-[#94701E]">
                {sectionTitleMap[activeSection].eyebrow}
              </p>
              <h1 className="truncate font-serif text-lg font-semibold text-[#102340] sm:text-xl">
                {sectionTitleMap[activeSection].title}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/admin/profile"
                aria-label="Open administrator profile"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#C8A95B] bg-[#102340] font-serif text-xs font-semibold text-white md:hidden"
              >
                {initials}
              </Link>
            </div>
          </div>
        </header>

        {!isOnline && (
          <div
            role="status"
            className="mx-4 mt-3 flex items-center gap-2.5 border-l-2 border-[#C8A95B] bg-[#F7F8FA] px-4 py-2.5 text-xs text-[#102340] sm:mx-6"
          >
            <WifiOff className="h-4 w-4 shrink-0 text-[#94701E]" />
            <span>Offline connection detected. Live campus records require internet access.</span>
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 min-w-0 px-4 py-5 pb-24 sm:px-6 sm:py-7 md:pb-10 space-y-7">
          {statusNotice && (
            <div
              role={statusNotice.type === 'err' ? 'alert' : 'status'}
              className={`flex items-start justify-between gap-3 border-l-2 px-4 py-3 text-xs font-medium ${
                statusNotice.type === 'err'
                  ? 'border-red-600 bg-red-50/60 text-red-800'
                  : 'border-[#C8A95B] bg-[#F7F8FA] text-[#102340]'
              }`}
            >
              <span>{statusNotice.text}</span>
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={() => setStatusNotice(null)}
                className="shrink-0 text-[#697586] hover:text-[#102340]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* =================================================================
              SECTION 1: OVERVIEW
              ================================================================= */}
          {activeSection === 'overview' && (
            <div className="space-y-8">
              {/* Pending counts in hairline-divided strip */}
              <section
                aria-label="Pending queue overview"
                className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E7EB] border-y border-[#E5E7EB]"
              >
                <Link
                  to="/admin/approvals"
                  onClick={() => setApprovalsTab('vault')}
                  className="bg-white p-4 sm:p-5 hover:bg-[#F7F8FA] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#697586]">
                      Resources Pending
                    </span>
                    <FileCheck className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
                  </div>
                  <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold tabular-nums text-[#102340]">
                    {pendingResourcesCount}
                  </p>
                  <p className="mt-0.5 text-xs text-[#697586] tabular-nums">
                    {approvedResourcesCount} approved
                  </p>
                </Link>

                <Link
                  to="/admin/approvals?tab=books"
                  onClick={() => setApprovalsTab('books')}
                  className="bg-white p-4 sm:p-5 hover:bg-[#F7F8FA] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#697586]">
                      Book Bank Pending
                    </span>
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
                  </div>
                  <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold tabular-nums text-[#102340]">
                    {pendingBooksCount}
                  </p>
                  <p className="mt-0.5 text-xs text-[#697586] tabular-nums">
                    {availableBooksCount} available
                  </p>
                </Link>

                <Link
                  to="/admin/approvals?tab=lostfound"
                  onClick={() => setApprovalsTab('lostfound')}
                  className="bg-white p-4 sm:p-5 hover:bg-[#F7F8FA] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#697586]">
                      Ownership Claims
                    </span>
                    <ClipboardList className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
                  </div>
                  <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold tabular-nums text-[#102340]">
                    {pendingClaimsCount}
                  </p>
                  <p className="mt-0.5 text-xs text-[#697586] tabular-nums">
                    {lostFoundItems.length} reports
                  </p>
                </Link>

                <Link
                  to="/admin/reports"
                  className="bg-white p-4 sm:p-5 hover:bg-[#F7F8FA] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#697586]">
                      Open Concerns
                    </span>
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
                  </div>
                  <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold tabular-nums text-[#102340]">
                    {openConcernsCount}
                  </p>
                  <p className="mt-0.5 text-xs text-[#697586] tabular-nums">
                    {grievances.length} total logged
                  </p>
                </Link>
              </section>

              {/* Operations & Summary */}
              <div className="grid gap-8 lg:grid-cols-12">
                <section className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-serif text-lg font-semibold text-[#102340]">
                      Administrative Operations
                    </h2>
                    <span className="text-xs text-[#697586] tabular-nums">
                      {profiles.length} accounts · {departments.length} departments
                    </span>
                  </div>

                  <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    <Link
                      to="/admin/approvals?tab=publish"
                      onClick={() => setApprovalsTab('publish')}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-3 text-sm font-medium text-[#102340] hover:text-[#94701E] transition-colors"
                    >
                      <span>Publish Official Resource</span>
                      <Upload className="h-4 w-4 shrink-0 text-[#94701E]" />
                    </Link>

                    <Link
                      to="/admin/reports"
                      className="flex min-h-[48px] items-center justify-between gap-3 py-3 text-sm font-medium text-[#102340] hover:text-[#94701E] transition-colors"
                    >
                      <span>Review Student Concerns</span>
                      <MessageSquare className="h-4 w-4 shrink-0 text-[#94701E]" />
                    </Link>

                    <Link
                      to="/admin/management?sub=faculty"
                      onClick={() => setManagementTab('faculty')}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-3 text-sm font-medium text-[#102340] hover:text-[#94701E] transition-colors"
                    >
                      <span>Verify Faculty Accounts</span>
                      <Users className="h-4 w-4 shrink-0 text-[#94701E]" />
                    </Link>

                    <Link
                      to="/admin/management?sub=contacts"
                      onClick={() => setManagementTab('contacts')}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-3 text-sm font-medium text-[#102340] hover:text-[#94701E] transition-colors"
                    >
                      <span>Manage Important Contacts ({contacts.length})</span>
                      <PhoneCall className="h-4 w-4 shrink-0 text-[#94701E]" />
                    </Link>
                  </div>
                </section>

                <section className="lg:col-span-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-[#94701E]" />
                    <h2 className="font-serif text-lg font-semibold text-[#102340]">
                      Document Archive
                    </h2>
                  </div>
                  <dl className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] text-xs">
                    <div className="flex items-center justify-between py-3">
                      <dt className="text-[#697586]">Academic Documents</dt>
                      <dd className="font-semibold tabular-nums text-[#102340]">
                        {resources.length} files · {formatBytes(totalVaultBytes)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between py-3">
                      <dt className="text-[#697586]">Commons Photographs</dt>
                      <dd className="font-semibold tabular-nums text-[#102340]">
                        {commonsImageCount} images
                      </dd>
                    </div>
                    <div className="flex items-center justify-between py-3">
                      <dt className="text-[#697586]">Access Policy</dt>
                      <dd className="font-medium text-[#102340]">Private Institutional</dd>
                    </div>
                  </dl>
                  <p className="text-xs leading-relaxed text-[#697586]">
                    Safe Campus cases are handled separately in the Welfare Office.
                  </p>
                </section>
              </div>
            </div>
          )}

          {/* =================================================================
              SECTION 2: APPROVALS & PUBLISHING
              ================================================================= */}
          {activeSection === 'approvals' && (
            <div className="space-y-5">
              {/* Sub-navigation tabs */}
              <div
                role="tablist"
                aria-label="Approval queues"
                className="flex flex-wrap gap-x-5 gap-y-1 border-b border-[#E5E7EB]"
              >
                {(
                  [
                    { id: 'vault', label: `Academic Resources (${pendingResourcesCount})` },
                    { id: 'publish', label: 'Publish Official' },
                    { id: 'books', label: `Book Bank (${pendingBooksCount})` },
                    { id: 'lostfound', label: `Lost & Found (${pendingClaimsCount})` },
                  ] as { id: ApprovalsTab; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    role="tab"
                    type="button"
                    aria-selected={approvalsTab === item.id}
                    onClick={() => {
                      setApprovalsTab(item.id);
                      setSearchParams({ tab: item.id });
                    }}
                    className={`min-h-[42px] border-b-2 px-1 py-2 text-xs font-medium transition-colors ${
                      approvalsTab === item.id
                        ? 'border-[#102340] text-[#102340]'
                        : 'border-transparent text-[#697586] hover:text-[#102340]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Tab 2A: Academic Resources Approvals */}
              {approvalsTab === 'vault' && (
                <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                  {resources.length === 0 ? (
                    <p className="py-6 text-sm text-[#697586]">No academic resources uploaded yet.</p>
                  ) : (
                    resources.map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs text-[#697586] break-words">
                            {r.departmentName} · {r.subject} · {r.contributorName} ({r.contributorLabel})
                          </p>
                          <h2 className="font-serif text-base font-semibold text-[#102340] break-words">
                            {r.title}
                          </h2>
                          <p className="text-xs font-medium text-[#94701E]">
                            {formatModerationStatus(r.status)} · {formatBytes(r.fileSizeBytes)}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          {r.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await moderateResource(r.id, 'approved');
                                notify(
                                  res.ok ? 'ok' : 'err',
                                  res.ok ? `Approved "${r.title}".` : res.error || 'Failed to approve.'
                                );
                              }}
                              className="inline-flex min-h-[40px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md bg-[#102340] px-3.5 py-2 text-xs font-medium text-white"
                            >
                              <Check className="h-3.5 w-3.5 text-[#C8A95B]" />
                              <span>Approve</span>
                            </button>
                          )}
                          {r.status === 'pending_approval' && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await moderateResource(r.id, 'rejected');
                                notify(
                                  res.ok ? 'ok' : 'err',
                                  res.ok ? `Rejected "${r.title}".` : res.error || 'Failed to reject.'
                                );
                              }}
                              className="inline-flex min-h-[40px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] px-3.5 py-2 text-xs text-[#697586]"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </button>
                          )}
                          {r.status !== 'removed' && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await moderateResource(r.id, 'removed');
                                notify(
                                  res.ok ? 'ok' : 'err',
                                  res.ok ? `Removed "${r.title}".` : res.error || 'Failed to remove.'
                                );
                              }}
                              className="inline-flex min-h-[40px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md border border-red-200 px-3.5 py-2 text-xs text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Tab 2B: Official Resource Publishing */}
              {approvalsTab === 'publish' && (
                <form
                  noValidate
                  onSubmit={handleOfficialUpload}
                  className="max-w-3xl space-y-5 border-t border-[#E5E7EB] pt-5"
                >
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-[#102340]">
                      Publish Official Institutional Resource
                    </h2>
                    <p className="mt-1 text-xs text-[#697586]">
                      Authorized resources uploaded here publish directly to Academic Resources.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="min-w-0 sm:col-span-2">
                      <label htmlFor="admin-off-title" className="block text-xs font-semibold text-[#202938]">
                        Document Title <span className="text-[#94701E]">*</span>
                      </label>
                      <input
                        id="admin-off-title"
                        type="text"
                        value={offTitle}
                        onChange={(e) => {
                          setOffTitle(e.target.value);
                          setOffErrors((p) => ({ ...p, title: undefined }));
                        }}
                        placeholder="e.g., Academic Calendar & Examination Regulations"
                        className={`mt-1 w-full min-h-[44px] rounded-md border bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                          offErrors.title ? 'border-red-400' : 'border-[#E5E7EB]'
                        }`}
                      />
                      {offErrors.title && (
                        <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                          {offErrors.title}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="admin-off-dept" className="block text-xs font-semibold text-[#202938]">
                        Department
                      </label>
                      <select
                        id="admin-off-dept"
                        value={offDept}
                        onChange={(e) => {
                          setOffDept(e.target.value);
                          const d = departments.find((x) => x.id === e.target.value);
                          if (d?.subjects[0]) setOffSubject(d.subjects[0]);
                        }}
                        className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm"
                      >
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="min-w-0">
                      <label htmlFor="admin-off-type" className="block text-xs font-semibold text-[#202938]">
                        Resource Type
                      </label>
                      <select
                        id="admin-off-type"
                        value={offType}
                        onChange={(e) => setOffType(e.target.value as ResourceType)}
                        className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm"
                      >
                        <option value="Authorized Document">Authorized Document</option>
                        <option value="Practical Manual">Practical Manual</option>
                        <option value="Question Paper">Question Paper</option>
                      </select>
                    </div>

                    <div className="min-w-0 sm:col-span-2">
                      <FileUploadField
                        id="admin-official-pdf"
                        label="Official PDF Document"
                        helperText="PDF files only (.pdf), up to 15 MB."
                        kind="vault_pdf"
                        required
                        file={offFile}
                        onFileChange={(f) => {
                          setOffFile(f);
                          setOffErrors((p) => ({ ...p, file: undefined }));
                        }}
                        externalError={offErrors.file}
                        uploading={offUploading}
                        progress={offProgress}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={offUploading}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
                  >
                    <Upload className="h-4 w-4 text-[#C8A95B]" />
                    <span>{offUploading ? 'Publishing...' : 'Publish Official Resource'}</span>
                  </button>
                </form>
              )}

              {/* Tab 2C: Book Bank Management */}
              {approvalsTab === 'books' && (
                <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                  {donations.length === 0 ? (
                    <p className="py-6 text-sm text-[#697586]">No Book Bank contributions recorded yet.</p>
                  ) : (
                    donations.map((d) => {
                      const resv = reservations.find((r) => r.donationId === d.id);
                      return (
                        <div
                          key={d.id}
                          className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs text-[#697586] break-words">
                              {d.itemType} · {d.departmentName} · Shared by {d.donorName}
                            </p>
                            <h2 className="font-serif text-base font-semibold text-[#102340] break-words">
                              {d.title}
                            </h2>
                            <p className="text-xs text-[#94701E] break-words">
                              {formatModerationStatus(d.status)}
                              {resv ? ` · Reserved by ${resv.reservedByName} (${resv.collectionCode})` : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            {d.status === 'pending_approval' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await moderateBookDonation(d.id, 'available');
                                  notify(
                                    res.ok ? 'ok' : 'err',
                                    res.ok ? `Approved "${d.title}" for sharing.` : res.error || 'Action failed.'
                                  );
                                }}
                                className="min-h-[40px] flex-1 sm:flex-initial rounded-md bg-[#102340] px-3.5 py-2 text-xs font-medium text-white"
                              >
                                Approve for Sharing
                              </button>
                            )}
                            {d.status === 'reserved' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await moderateBookDonation(d.id, 'collected');
                                  notify(
                                    res.ok ? 'ok' : 'err',
                                    res.ok ? `Marked "${d.title}" as collected.` : res.error || 'Action failed.'
                                  );
                                }}
                                className="min-h-[40px] flex-1 sm:flex-initial rounded-md bg-[#C8A95B] px-3.5 py-2 text-xs font-semibold text-[#102340]"
                              >
                                Mark Collected
                              </button>
                            )}
                            {d.status !== 'removed' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await moderateBookDonation(d.id, 'removed');
                                  notify(
                                    res.ok ? 'ok' : 'err',
                                    res.ok ? `Removed "${d.title}".` : res.error || 'Action failed.'
                                  );
                                }}
                                className="min-h-[40px] flex-1 sm:flex-initial rounded-md border border-red-200 px-3.5 py-2 text-xs text-red-700"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Tab 2D: Lost & Found & Ownership Claims */}
              {approvalsTab === 'lostfound' && (
                <div className="space-y-6">
                  <section className="space-y-3">
                    <h2 className="font-serif text-lg font-semibold text-[#102340]">
                      Ownership Claims Verification ({claims.length})
                    </h2>
                    {claims.length === 0 ? (
                      <p className="border-t border-[#E5E7EB] py-4 text-xs text-[#697586]">
                        No ownership claims awaiting verification.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                        {claims.map((c) => (
                          <div
                            key={c.id}
                            className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-semibold text-[#102340] break-words">{c.itemName}</p>
                              <p className="text-xs text-[#697586]">
                                Claimant: {c.claimantName} · {formatModerationStatus(c.status)}
                              </p>
                              <p className="text-xs text-[#202938] break-words">Proof: {c.proofDescription}</p>
                            </div>
                            {c.status === 'pending' && (
                              <div className="flex flex-wrap gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await verifyItemClaim(c.id, 'verified');
                                    notify(
                                      res.ok ? 'ok' : 'err',
                                      res.ok ? `Verified ownership claim for "${c.itemName}".` : res.error || 'Action failed.'
                                    );
                                  }}
                                  className="min-h-[40px] flex-1 sm:flex-initial rounded-md bg-[#102340] px-3.5 py-2 text-xs font-medium text-white"
                                >
                                  Verify &amp; Resolve
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await verifyItemClaim(c.id, 'rejected');
                                    notify(
                                      res.ok ? 'ok' : 'err',
                                      res.ok ? `Rejected claim for "${c.itemName}".` : res.error || 'Action failed.'
                                    );
                                  }}
                                  className="min-h-[40px] flex-1 sm:flex-initial rounded-md border border-[#E5E7EB] px-3.5 py-2 text-xs text-[#697586]"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {lostFoundItems.length === 0 ? (
                      <p className="py-6 text-sm text-[#697586]">No Lost &amp; Found reports yet.</p>
                    ) : (
                      lostFoundItems.map((i) => (
                        <div
                          key={i.id}
                          className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs text-[#697586] break-words">
                              {i.reportType.toUpperCase()} · {i.category} · {i.campusLocation}
                            </p>
                            <h3 className="font-serif text-base font-semibold text-[#102340] break-words">
                              {i.itemName}
                            </h3>
                            <p className="text-xs text-[#94701E]">{formatModerationStatus(i.status)}</p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            {i.status !== 'resolved' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await moderateLostFound(i.id, 'resolved');
                                  notify(
                                    res.ok ? 'ok' : 'err',
                                    res.ok ? `Resolved "${i.itemName}".` : res.error || 'Action failed.'
                                  );
                                }}
                                className="min-h-[40px] flex-1 sm:flex-initial rounded-md border border-[#E5E7EB] px-3.5 py-2 text-xs font-medium text-[#102340]"
                              >
                                Mark Resolved
                              </button>
                            )}
                            {i.status !== 'removed' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await moderateLostFound(i.id, 'removed');
                                  notify(
                                    res.ok ? 'ok' : 'err',
                                    res.ok ? `Removed "${i.itemName}".` : res.error || 'Action failed.'
                                  );
                                }}
                                className="min-h-[40px] flex-1 sm:flex-initial rounded-md border border-red-200 px-3.5 py-2 text-xs text-red-700"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </section>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              SECTION 3: STUDENT CONCERNS REPORTS
              ================================================================= */}
          {activeSection === 'reports' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#E5E7EB]">
                <div
                  role="tablist"
                  aria-label="Filter student concerns"
                  className="flex flex-wrap gap-x-5 gap-y-1"
                >
                  {(
                    [
                      { id: 'all', label: `All (${grievances.length})` },
                      { id: 'open', label: `Open (${openConcernsCount})` },
                      { id: 'resolved', label: `Resolved (${grievances.length - openConcernsCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      role="tab"
                      type="button"
                      aria-selected={reportFilter === f.id}
                      onClick={() => setReportFilter(f.id)}
                      className={`min-h-[42px] border-b-2 px-1 py-2 text-xs font-medium transition-colors ${
                        reportFilter === f.id
                          ? 'border-[#102340] text-[#102340]'
                          : 'border-transparent text-[#697586] hover:text-[#102340]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <p className="pb-2 text-xs text-[#697586]">
                  Safe Campus cases are handled separately in the Welfare Office.
                </p>
              </div>

              {filteredGrievances.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#697586]">
                  No student concerns match this filter.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] border-b border-[#E5E7EB]">
                  {filteredGrievances.map((g) => {
                    const isOpen = selectedGrievanceId === g.id;
                    const officeValue = grvOffices[g.id] ?? g.assignedOffice;
                    const saving = grvSavingId === g.id;
                    return (
                      <div key={g.id} className="py-4 space-y-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs font-semibold text-[#94701E] break-words">
                              {g.category} · {g.isAnonymous ? 'Anonymous' : 'Confidential'} ·{' '}
                              <span className="tabular-nums text-[#697586]">
                                {new Date(g.createdAt).toLocaleDateString()}
                              </span>
                            </p>
                            <h2 className="font-serif text-lg font-semibold text-[#102340] break-words">
                              {g.subject}
                            </h2>
                            <p className="text-xs text-[#697586] break-words">
                              Assigned Office: <strong className="text-[#202938]">{g.assignedOffice}</strong>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 shrink-0">
                            <span className="text-xs font-semibold text-[#102340]">
                              {formatReportStatusLabel(g.status)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedGrievanceId(isOpen ? null : g.id)}
                              className="min-h-[40px] w-full sm:w-auto rounded-md border border-[#E5E7EB] px-3.5 py-1.5 text-xs font-medium text-[#102340] hover:border-[#102340]"
                            >
                              {isOpen ? 'Close' : 'Review'}
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="mt-2 space-y-4 border-l-2 border-[#C8A95B] pl-4 py-1">
                            <div className="space-y-1.5 text-sm text-[#202938] break-words">
                              <p>{g.description}</p>
                              {g.location && (
                                <p className="text-xs text-[#697586]">Location: {g.location}</p>
                              )}
                            </div>

                            {g.updates.length > 0 && (
                              <div className="space-y-1.5 border-t border-[#E5E7EB] pt-3">
                                <p className="text-xs font-semibold text-[#102340]">
                                  Case History
                                </p>
                                <ol className="space-y-1.5">
                                  {g.updates.map((u) => (
                                    <li key={u.id} className="text-xs text-[#697586] break-words">
                                      <strong className="text-[#102340]">
                                        {formatReportStatusLabel(u.status)}:
                                      </strong>{' '}
                                      {u.note} (
                                      <span className="tabular-nums">
                                        {new Date(u.createdAt).toLocaleDateString()}
                                      </span>
                                      )
                                    </li>
                                  ))}
                                </ol>
                              </div>
                            )}

                            <div className="grid gap-3 border-t border-[#E5E7EB] pt-3 sm:grid-cols-2">
                              <div className="min-w-0">
                                <label
                                  htmlFor={`grv-office-${g.id}`}
                                  className="block text-xs font-semibold text-[#202938]"
                                >
                                  Assign Responsible Office
                                </label>
                                <select
                                  id={`grv-office-${g.id}`}
                                  value={officeValue}
                                  onChange={(e) =>
                                    setGrvOffices((m) => ({ ...m, [g.id]: e.target.value }))
                                  }
                                  className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-xs"
                                >
                                  {RESPONSIBLE_OFFICES.map((off) => (
                                    <option key={off} value={off}>
                                      {off}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="min-w-0">
                                <label
                                  htmlFor={`grv-note-${g.id}`}
                                  className="block text-xs font-semibold text-[#202938]"
                                >
                                  Public Status Note
                                </label>
                                <input
                                  id={`grv-note-${g.id}`}
                                  type="text"
                                  value={grvNotes[g.id] || ''}
                                  onChange={(e) =>
                                    setGrvNotes((m) => ({ ...m, [g.id]: e.target.value }))
                                  }
                                  placeholder="Explain action taken or next steps..."
                                  className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-xs"
                                />
                              </div>
                            </div>

                            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                              <button
                                type="button"
                                disabled={saving || g.status === 'resolved'}
                                onClick={() => handleConcernUpdate(g.id, g.status, g.assignedOffice)}
                                className="min-h-[40px] w-full sm:w-auto rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#102340] hover:border-[#102340] disabled:opacity-50"
                              >
                                Save Assignment / Note
                              </button>
                              {(['acknowledged', 'under_review', 'resolved'] as ReportStatus[]).map(
                                (st) => {
                                  const allowed =
                                    st !== g.status &&
                                    isValidGrievanceStatusTransition(g.status, st);
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      disabled={saving || !allowed}
                                      onClick={() => handleConcernUpdate(g.id, st, g.assignedOffice)}
                                      className={`min-h-[40px] w-full sm:w-auto rounded-md px-3.5 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                                        st === 'resolved'
                                          ? 'bg-[#102340] text-white'
                                          : 'border border-[#E5E7EB] bg-white text-[#102340] hover:border-[#102340]'
                                      }`}
                                    >
                                      {st === 'resolved'
                                        ? 'Mark Resolved'
                                        : `Set ${formatReportStatusLabel(st)}`}
                                    </button>
                                  );
                                }
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              SECTION 4: MANAGEMENT (Faculty, Contact Directory, Departments, Archive/Logs)
              ================================================================= */}
          {activeSection === 'management' && (
            <div className="space-y-5">
              <div
                role="tablist"
                aria-label="Management modules"
                className="flex flex-wrap gap-x-5 gap-y-1 border-b border-[#E5E7EB]"
              >
                {(
                  [
                    { id: 'faculty', label: `Faculty (${profiles.length})` },
                    { id: 'contacts', label: `Contacts (${contacts.length})` },
                    { id: 'departments', label: `Departments (${departments.length})` },
                    { id: 'storage', label: 'Archive & Logs' },
                  ] as { id: ManagementTab; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    role="tab"
                    type="button"
                    aria-selected={managementTab === item.id}
                    onClick={() => {
                      setManagementTab(item.id);
                      setSearchParams({ sub: item.id });
                    }}
                    className={`min-h-[42px] border-b-2 px-1 py-2 text-xs font-medium transition-colors ${
                      managementTab === item.id
                        ? 'border-[#102340] text-[#102340]'
                        : 'border-transparent text-[#697586] hover:text-[#102340]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Tab 4A: Faculty Verification */}
              {managementTab === 'faculty' && (
                <div className="space-y-4">
                  <p className="text-xs text-[#697586]">
                    Administrator and Welfare Officer permissions are managed centrally by the college system administrator.
                  </p>
                  <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {profiles.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-serif text-base font-semibold text-[#102340] break-words">
                              {p.fullName}
                            </span>
                            {p.isVerifiedFaculty && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#94701E]">
                                <Award className="h-3.5 w-3.5 text-[#C8A95B]" />
                                Verified Faculty
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#697586] break-all">
                            {p.email} · {p.departmentName || 'No Dept'} ·{' '}
                            {p.roles.map(formatRoleLabel).join(', ')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await toggleFacultyVerification(p.id, !p.isVerifiedFaculty);
                            notify(
                              res.ok ? 'ok' : 'err',
                              res.ok
                                ? `${!p.isVerifiedFaculty ? 'Verified' : 'Revoked'} faculty status for ${p.fullName}.`
                                : res.error || 'Unable to update faculty verification.'
                            );
                          }}
                          className={`min-h-[40px] w-full sm:w-auto shrink-0 rounded-md px-4 py-2 text-xs font-medium ${
                            p.isVerifiedFaculty
                              ? 'border border-[#E5E7EB] text-[#697586]'
                              : 'bg-[#102340] text-white'
                          }`}
                        >
                          {p.isVerifiedFaculty ? 'Revoke Faculty Badge' : 'Verify as Faculty'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 4B: Contact Directory */}
              {managementTab === 'contacts' && (
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[#697586]">
                      Entries configured here appear under Support → Important Contacts and Care &amp; Guidance.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddContact((v) => !v);
                        setNewContactError(null);
                      }}
                      className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white shrink-0"
                    >
                      <Plus className="h-4 w-4 text-[#C8A95B]" />
                      <span>Add Contact</span>
                    </button>
                  </div>

                  {showAddContact && (
                    <form
                      noValidate
                      onSubmit={handleAddContact}
                      className="space-y-4 border-y border-[#C8A95B] py-5"
                    >
                      <h2 className="font-serif text-lg font-semibold text-[#102340]">
                        Add Directory Contact
                      </h2>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="min-w-0">
                          <label htmlFor="add-c-group" className="block text-xs font-semibold text-[#202938]">
                            Directory Group
                          </label>
                          <select
                            id="add-c-group"
                            value={newContactGroup}
                            onChange={(e) => setNewContactGroup(e.target.value as SupportContactGroup)}
                            className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
                          >
                            {CONTACT_GROUP_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="min-w-0">
                          <label htmlFor="add-c-title" className="block text-xs font-semibold text-[#202938]">
                            Office or Contact Title <span className="text-[#94701E]">*</span>
                          </label>
                          <input
                            id="add-c-title"
                            type="text"
                            value={newContactTitle}
                            onChange={(e) => setNewContactTitle(e.target.value)}
                            placeholder="e.g., Student Welfare Office"
                            className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
                          />
                        </div>
                        <div className="min-w-0">
                          <label htmlFor="add-c-role" className="block text-xs font-semibold text-[#202938]">
                            Designation
                          </label>
                          <input
                            id="add-c-role"
                            type="text"
                            value={newContactRole}
                            onChange={(e) => setNewContactRole(e.target.value)}
                            placeholder="e.g., Welfare Coordinator"
                            className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
                          />
                        </div>
                        <div className="min-w-0">
                          <label htmlFor="add-c-phone" className="block text-xs font-semibold text-[#202938]">
                            Phone Number
                          </label>
                          <input
                            id="add-c-phone"
                            type="tel"
                            value={newContactPhone}
                            onChange={(e) => setNewContactPhone(e.target.value)}
                            placeholder="e.g., +91 484 000 0000"
                            className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
                          />
                        </div>
                        <div className="min-w-0">
                          <label htmlFor="add-c-email" className="block text-xs font-semibold text-[#202938]">
                            Institutional Email
                          </label>
                          <input
                            id="add-c-email"
                            type="email"
                            value={newContactEmail}
                            onChange={(e) => setNewContactEmail(e.target.value)}
                            placeholder="office@college.edu"
                            className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
                          />
                        </div>
                        <div className="min-w-0">
                          <label htmlFor="add-c-avail" className="block text-xs font-semibold text-[#202938]">
                            Office Hours
                          </label>
                          <input
                            id="add-c-avail"
                            type="text"
                            value={newContactAvail}
                            onChange={(e) => setNewContactAvail(e.target.value)}
                            placeholder="Mon–Fri, 9:30 AM – 4:30 PM"
                            className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
                          />
                        </div>
                      </div>
                      {newContactError && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {newContactError}
                        </p>
                      )}
                      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button
                          type="button"
                          onClick={() => setShowAddContact(false)}
                          className="min-h-[44px] w-full sm:w-auto rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#697586]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="min-h-[44px] w-full sm:w-auto rounded-md bg-[#102340] px-5 py-2 text-xs font-medium text-white"
                        >
                          Create Contact
                        </button>
                      </div>
                    </form>
                  )}

                  {contacts.length === 0 ? (
                    <p className="border-y border-[#E5E7EB] py-8 text-center text-sm text-[#697586]">
                      No directory entries configured yet. Use &ldquo;Add Contact&rdquo; above to add campus offices and helplines.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                      {contacts.map((c) => {
                        const isEditing = editingContactId === c.id;
                        return (
                          <div key={c.id} className="py-4 space-y-3">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0">
                                <p className="font-serif text-base font-semibold text-[#102340] break-words">
                                  {c.title}
                                </p>
                                <p className="text-xs text-[#697586] break-all">
                                  {c.roleLabel || 'Campus Office'} · {c.phone || 'No phone'} ·{' '}
                                  {c.email || 'No email'}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEditing) {
                                      setEditingContactId(null);
                                    } else {
                                      setEditingContactId(c.id);
                                      setCTitle(c.title);
                                      setCRole(c.roleLabel || '');
                                      setCPhone(c.phone || '');
                                      setCEmail(c.email || '');
                                      setCAvail(c.availability || '');
                                    }
                                  }}
                                  className="min-h-[40px] flex-1 sm:flex-initial rounded-md border border-[#E5E7EB] px-3.5 py-1.5 text-xs font-medium text-[#102340]"
                                >
                                  {isEditing ? 'Cancel' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await deleteSupportContact(c.id);
                                    notify(
                                      res.ok ? 'ok' : 'err',
                                      res.ok ? `Removed "${c.title}".` : res.error || 'Unable to remove contact.'
                                    );
                                  }}
                                  className="inline-flex min-h-[40px] flex-1 sm:flex-initial items-center justify-center gap-1 rounded-md border border-red-200 px-3.5 py-1.5 text-xs text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                            {isEditing && (
                              <div className="grid gap-3 border-t border-[#E5E7EB] pt-3 sm:grid-cols-2">
                                <input
                                  type="text"
                                  aria-label="Contact title"
                                  value={cTitle}
                                  onChange={(e) => setCTitle(e.target.value)}
                                  placeholder="Office / Contact Title"
                                  className="w-full min-h-[42px] rounded-md border border-[#E5E7EB] px-3 text-xs"
                                />
                                <input
                                  type="text"
                                  aria-label="Designation"
                                  value={cRole}
                                  onChange={(e) => setCRole(e.target.value)}
                                  placeholder="Designation"
                                  className="w-full min-h-[42px] rounded-md border border-[#E5E7EB] px-3 text-xs"
                                />
                                <input
                                  type="tel"
                                  aria-label="Phone number"
                                  value={cPhone}
                                  onChange={(e) => setCPhone(e.target.value)}
                                  placeholder="Phone number"
                                  className="w-full min-h-[42px] rounded-md border border-[#E5E7EB] px-3 text-xs"
                                />
                                <input
                                  type="email"
                                  aria-label="Email address"
                                  value={cEmail}
                                  onChange={(e) => setCEmail(e.target.value)}
                                  placeholder="Institutional email"
                                  className="w-full min-h-[42px] rounded-md border border-[#E5E7EB] px-3 text-xs"
                                />
                                <input
                                  type="text"
                                  aria-label="Office hours"
                                  value={cAvail}
                                  onChange={(e) => setCAvail(e.target.value)}
                                  placeholder="Availability hours"
                                  className="w-full min-h-[42px] rounded-md border border-[#E5E7EB] px-3 text-xs sm:col-span-2"
                                />
                                <div className="sm:col-span-2">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!cTitle.trim()) {
                                        notify('err', 'Contact title cannot be empty.');
                                        return;
                                      }
                                      const res = await updateSupportContact(c.id, {
                                        title: cTitle,
                                        roleLabel: cRole,
                                        phone: cPhone,
                                        email: cEmail,
                                        availability: cAvail,
                                      });
                                      setEditingContactId(null);
                                      notify(
                                        res.ok ? 'ok' : 'err',
                                        res.ok
                                          ? `Updated contact "${cTitle}".`
                                          : res.error || 'Failed to update contact.'
                                      );
                                    }}
                                    className="min-h-[40px] w-full sm:w-auto rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white"
                                  >
                                    Save Contact
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 4C: Departments & Subjects */}
              {managementTab === 'departments' && (
                <div className="space-y-6">
                  <form
                    noValidate
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setDeptFormError(null);
                      if (!newDeptCode.trim() || !newDeptName.trim()) {
                        setDeptFormError('Please enter both a department code and name.');
                        return;
                      }
                      const res = await createDepartment(newDeptCode, newDeptName);
                      if (res.ok) {
                        setNewDeptCode('');
                        setNewDeptName('');
                        notify('ok', 'Department created.');
                      } else {
                        setDeptFormError(res.error || 'Unable to create department.');
                      }
                    }}
                    className="space-y-3 border-b border-[#E5E7EB] pb-5"
                  >
                    <h2 className="font-serif text-lg font-semibold text-[#102340]">
                      Add Academic Department
                    </h2>
                    <div className="grid gap-2.5 sm:grid-cols-12">
                      <input
                        type="text"
                        aria-label="Department code"
                        value={newDeptCode}
                        onChange={(e) => setNewDeptCode(e.target.value)}
                        placeholder="Code (e.g. HIST)"
                        className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm uppercase sm:col-span-3"
                      />
                      <input
                        type="text"
                        aria-label="Department name"
                        value={newDeptName}
                        onChange={(e) => setNewDeptName(e.target.value)}
                        placeholder="Department Name"
                        className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm sm:col-span-6"
                      />
                      <button
                        type="submit"
                        className="min-h-[44px] w-full rounded-md bg-[#102340] px-4 text-xs font-medium text-white sm:col-span-3"
                      >
                        Add Department
                      </button>
                    </div>
                    {deptFormError && (
                      <p role="alert" className="text-xs font-medium text-red-700">
                        {deptFormError}
                      </p>
                    )}
                  </form>

                  <div className="divide-y divide-[#E5E7EB] border-b border-[#E5E7EB]">
                    {departments.map((d) => (
                      <div key={d.id} className="py-4 space-y-3">
                        <h3 className="font-serif text-lg font-semibold text-[#102340] break-words">
                          {d.name}{' '}
                          <span className="font-mono text-xs text-[#697586]">({d.code})</span>
                        </h3>
                        <p className="text-xs text-[#697586] break-words">
                          Subjects: {d.subjects.join(' · ') || 'None configured'}
                        </p>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            aria-label={`New subject for ${d.name}`}
                            value={newSubjectMap[d.id] || ''}
                            onChange={(e) =>
                              setNewSubjectMap((m) => ({ ...m, [d.id]: e.target.value }))
                            }
                            placeholder="Add subject name"
                            className="w-full flex-1 min-h-[42px] rounded-md border border-[#E5E7EB] px-3 text-sm"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await addDepartmentSubject(
                                d.id,
                                newSubjectMap[d.id] || ''
                              );
                              if (res.ok) {
                                setNewSubjectMap((m) => ({ ...m, [d.id]: '' }));
                                notify('ok', `Added subject to ${d.name}.`);
                              } else {
                                notify('err', res.error || 'Unable to add subject.');
                              }
                            }}
                            className="min-h-[42px] w-full sm:w-auto rounded-md border border-[#E5E7EB] px-4 text-xs font-medium text-[#102340]"
                          >
                            Add Subject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 4D: Archive & Activity Logs */}
              {managementTab === 'storage' && (
                <div className="space-y-7">
                  <section className="space-y-3">
                    <h2 className="font-serif text-lg font-semibold text-[#102340]">
                      Document Archive Summary
                    </h2>
                    <dl className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB] text-xs">
                      <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <dt className="font-semibold text-[#102340]">Academic Documents</dt>
                        <dd className="text-[#697586] tabular-nums">
                          {resources.length} PDFs · {formatBytes(totalVaultBytes)} · Private access
                        </dd>
                      </div>
                      <div className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <dt className="font-semibold text-[#102340]">Commons Photographs</dt>
                        <dd className="text-[#697586] tabular-nums">
                          {commonsImageCount} photographs · Book Bank &amp; Lost &amp; Found
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section className="space-y-3">
                    <h2 className="font-serif text-lg font-semibold text-[#102340]">
                      Activity Log
                    </h2>
                    <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                      {auditLogs.length === 0 ? (
                        <p className="py-6 text-sm text-[#697586]">No activity entries recorded yet.</p>
                      ) : (
                        auditLogs.map((log) => (
                          <div key={log.id} className="py-3.5 text-xs space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[#102340] break-words">
                                {log.action}
                              </span>
                              <span className="tabular-nums text-[#697586]">
                                {new Date(log.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-[#202938] break-words">{log.details}</p>
                            <p className="text-[#697586]">By {log.actorName}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              SECTION 5: DEDICATED ADMINISTRATOR PROFILE & SESSION
              ================================================================= */}
          {activeSection === 'profile' && (
            <div className="space-y-7">
              <section className="border-b border-[#E5E7EB] pb-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#C8A95B] bg-[#102340] font-serif text-lg font-semibold text-white">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-serif text-xl font-semibold text-[#102340] break-words">
                          {currentUser.fullName}
                        </h2>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#94701E]">
                          <Shield className="h-3.5 w-3.5 text-[#C8A95B]" />
                          College Administrator
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#697586] break-all">{currentUser.email}</p>
                      <p className="mt-0.5 text-xs text-[#697586]">
                        {currentUser.departmentName || 'Administration'}
                        {currentUser.facultyDesignation ? ` · ${currentUser.facultyDesignation}` : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] shrink-0"
                  >
                    <LogOut className="h-4 w-4 text-[#C8A95B]" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </section>

              <div className="grid gap-8 lg:grid-cols-2">
                <form
                  noValidate
                  onSubmit={handleProfileSave}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#102340]">
                    <User className="h-4 w-4 text-[#94701E]" />
                    <span>Edit Profile</span>
                  </div>

                  <div>
                    <label htmlFor="admin-prof-name" className="block text-xs font-semibold text-[#202938]">
                      Full Name <span className="text-[#94701E]">*</span>
                    </label>
                    <input
                      id="admin-prof-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-prof-dept" className="block text-xs font-semibold text-[#202938]">
                      Department / Office
                    </label>
                    <select
                      id="admin-prof-dept"
                      value={deptId}
                      onChange={(e) => setDeptId(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Select department</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="admin-prof-desig" className="block text-xs font-semibold text-[#202938]">
                      Administrative Designation
                    </label>
                    <input
                      id="admin-prof-desig"
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g., Administrative Coordinator"
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm"
                    />
                  </div>

                  {profileMsg && (
                    <p
                      role={profileMsg.type === 'err' ? 'alert' : 'status'}
                      className={`text-xs font-medium ${
                        profileMsg.type === 'ok' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {profileMsg.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="min-h-[44px] w-full sm:w-auto rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60"
                  >
                    {profileSaving ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>

                <div className="space-y-6">
                  <form
                    noValidate
                    onSubmit={handlePasswordSubmit}
                    className="space-y-4 border-t border-[#E5E7EB] pt-5 lg:border-t-0 lg:pt-0"
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#102340]">
                      <KeyRound className="h-4 w-4 text-[#94701E]" />
                      <span>Update Password</span>
                    </div>

                    {backendMode !== 'supabase' && (
                      <div>
                        <label htmlFor="admin-curr-pass" className="block text-xs font-semibold text-[#202938]">
                          Current Password
                        </label>
                        <input
                          id="admin-curr-pass"
                          type="password"
                          value={currPass}
                          onChange={(e) => setCurrPass(e.target.value)}
                          className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm"
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="admin-new-pass" className="block text-xs font-semibold text-[#202938]">
                        New Password (min 8 characters)
                      </label>
                      <input
                        id="admin-new-pass"
                        type="password"
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm"
                      />
                    </div>

                    {passMsg && (
                      <p
                        role={passMsg.type === 'err' ? 'alert' : 'status'}
                        className={`text-xs font-medium ${
                          passMsg.type === 'ok' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {passMsg.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={passSaving}
                      className="min-h-[44px] w-full sm:w-auto rounded-md border border-[#E5E7EB] bg-white px-5 py-2 text-sm font-medium text-[#102340] hover:border-[#102340] disabled:opacity-60"
                    >
                      {passSaving ? 'Updating...' : 'Update Password'}
                    </button>
                  </form>

                  <section className="space-y-4 border-t border-[#E5E7EB] pt-5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#102340]">
                      <Settings className="h-4 w-4 text-[#94701E]" />
                      <span>Preferences</span>
                    </div>

                    <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[#102340]">Reduced Motion</p>
                        <p className="text-xs text-[#697586]">Minimize transitions across pages.</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={preferences.reducedMotion}
                        onChange={(e) => updatePreferences({ reducedMotion: e.target.checked })}
                        className="h-5 w-5 shrink-0 rounded border-[#E5E7EB] text-[#102340]"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-3 border-t border-[#E5E7EB] pt-4">
                      <PWAInstallButton variant="compact" />
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#697586]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#94701E]" />
                        Institutional Directory
                      </span>
                    </div>
                  </section>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation */}
      <nav
        aria-label="Administration mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E7EB] bg-white pb-safe md:hidden"
      >
        <div className="grid h-[58px] grid-cols-5 items-center">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium transition-colors ${
                    isActive ? 'text-[#102340]' : 'text-[#697586]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`relative flex h-6 w-8 items-center justify-center ${
                        isActive ? 'text-[#94701E]' : ''
                      }`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={isActive ? 2.2 : 1.75} />
                      {item.badge !== undefined && (
                        <span className="absolute -top-0.5 right-0 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#102340] px-1 text-[9px] font-semibold tabular-nums text-[#C8A95B]">
                          {item.badge > 9 ? '9+' : item.badge}
                        </span>
                      )}
                    </span>
                    <span className="w-full truncate text-center leading-none">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
