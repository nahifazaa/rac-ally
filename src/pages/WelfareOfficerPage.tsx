import React, { useEffect, useMemo, useState } from 'react';
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  FolderOpen,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Search,
  User,
} from 'lucide-react';
import { WelfareCaseDetailView } from '../components/WelfareCaseDetailView';
import { useApp } from '../context/AppContext';
import type { ReportStatus, SafetyReport } from '../types/domain';
import {
  canAccessSafeCampusReports,
  filterVisibleSafetyReports,
  filterWelfareCases,
  formatCaseReference,
  formatReportStatusLabel,
  getWelfareCaseCounts,
  resolveWelfareSection,
  SAFETY_INCIDENT_CATEGORIES,
  type WelfareSection,
} from '../utils/workflows';

function statusTextClasses(status: ReportStatus): string {
  switch (status) {
    case 'submitted':
      return 'text-[#102340]';
    case 'acknowledged':
      return 'text-[#94701E]';
    case 'under_review':
      return 'text-[#102340]';
    case 'resolved':
      return 'text-emerald-700';
  }
}

interface CompactCaseRowProps {
  report: SafetyReport;
  fromSection: WelfareSection;
}

const CompactCaseRow: React.FC<CompactCaseRowProps> = ({ report, fromSection }) => (
  <Link
    to={`/welfare/cases/${report.id}`}
    state={{ fromSection }}
    className="group block w-full min-w-0 py-4 transition-colors hover:bg-[#F7F8FA]/60 focus:outline-none"
  >
    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 text-xs">
        <span className="font-mono font-semibold text-[#102340] break-all">
          {formatCaseReference(report.id)}
        </span>
        <span className="font-semibold text-[#94701E]">{report.incidentType}</span>
        <span className="text-[#697586]">· {report.isAnonymous ? 'Anonymous' : 'Confidential'}</span>
      </div>

      <span className={`text-xs font-semibold shrink-0 ${statusTextClasses(report.status)}`}>
        {formatReportStatusLabel(report.status)}
      </span>
    </div>

    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#202938] break-words [overflow-wrap:anywhere]">
      {report.summary}
    </p>

    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#697586] min-w-0">
      <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
        {report.location || 'Location not specified'} ·{' '}
        <span className="tabular-nums">
          {report.incidentDate || new Date(report.createdAt).toLocaleDateString()}
        </span>
      </span>
      <span className="inline-flex items-center gap-1 font-semibold text-[#102340] shrink-0 group-hover:text-[#94701E]">
        <span>Open Case</span>
        <ChevronRight className="h-3.5 w-3.5" />
      </span>
    </div>
  </Link>
);

export const WelfareOfficerPage: React.FC = () => {
  const { section, caseId } = useParams<{ section?: string; caseId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    backendMode,
    currentUser,
    internalNotesSchemaReady,
    departments,
    safetyReports,
    updateSafetyReportStatus,
    addSafetyReportInternalNote,
    updateOwnProfile,
    changePassword,
    signOut,
  } = useApp();

  const activeSection: WelfareSection = caseId ? 'active' : resolveWelfareSection(section);

  const [activeSearch, setActiveSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [activeStatusFilter, setActiveStatusFilter] = useState<string>(() => {
    const q = searchParams.get('status');
    return q === 'submitted' || q === 'acknowledged' || q === 'under_review' ? q : '';
  });
  const [activeSort, setActiveSort] = useState<'newest' | 'oldest'>('newest');

  const [resolvedSearch, setResolvedSearch] = useState('');
  const [resolvedCategory, setResolvedCategory] = useState('');
  const [resolvedSort, setResolvedSort] = useState<'newest' | 'oldest'>('newest');

  useEffect(() => {
    const q = searchParams.get('status');
    if (q === 'submitted' || q === 'acknowledged' || q === 'under_review') {
      setActiveStatusFilter(q);
    }
  }, [searchParams]);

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

  const visibleReports = useMemo(
    () =>
      currentUser ? filterVisibleSafetyReports(safetyReports, currentUser.roles) : [],
    [currentUser, safetyReports]
  );

  const counts = useMemo(() => getWelfareCaseCounts(visibleReports), [visibleReports]);

  const activeCases = useMemo(
    () =>
      filterWelfareCases(visibleReports, {
        scope: 'active',
        category: activeCategory,
        status: activeStatusFilter,
        searchQuery: activeSearch,
        sortOrder: activeSort,
      }),
    [visibleReports, activeCategory, activeStatusFilter, activeSearch, activeSort]
  );

  const resolvedCases = useMemo(
    () =>
      filterWelfareCases(visibleReports, {
        scope: 'resolved',
        category: resolvedCategory,
        searchQuery: resolvedSearch,
        sortOrder: resolvedSort,
      }),
    [visibleReports, resolvedCategory, resolvedSearch, resolvedSort]
  );

  const recentActivePreview = useMemo(
    () =>
      filterWelfareCases(visibleReports, {
        scope: 'active',
        sortOrder: 'newest',
      }).slice(0, 4),
    [visibleReports]
  );

  const selectedCase = useMemo(
    () => (caseId ? visibleReports.find((r) => r.id === caseId) ?? null : null),
    [caseId, visibleReports]
  );

  if (!currentUser || !canAccessSafeCampusReports(currentUser.roles)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4 py-12 text-center">
        <div className="w-full max-w-md space-y-4 border-t-2 border-t-[#C8A95B] border border-[#E5E7EB] bg-white p-6 sm:p-8">
          <Lock className="mx-auto h-8 w-8 text-[#94701E]" />
          <h1 className="font-serif text-2xl font-semibold text-[#102340]">
            Welfare Officer Access Only
          </h1>
          <p className="text-sm text-[#697586]">
            Only authorized college welfare officers may access Safe Campus case files.
          </p>
          <div className="pt-2">
            <Link
              to="/admin-login"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] sm:w-auto"
            >
              Institutional Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const initials = (currentUser.fullName || 'WO')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    navigate('/admin-login', { replace: true });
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
        ? { type: 'ok', text: 'Profile updated.' }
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

  const routeState = (location.state as { fromSection?: WelfareSection } | null) || null;
  const detailBackTarget =
    selectedCase?.status === 'resolved' || routeState?.fromSection === 'resolved'
      ? '/welfare/resolved'
      : routeState?.fromSection === 'overview'
      ? '/welfare'
      : '/welfare/active';
  const detailBackLabel =
    detailBackTarget === '/welfare/resolved'
      ? 'Back to Resolved Cases'
      : detailBackTarget === '/welfare'
      ? 'Back to Welfare Overview'
      : 'Back to Active Cases';

  const navHighlightSection: WelfareSection = caseId
    ? selectedCase?.status === 'resolved'
      ? 'resolved'
      : 'active'
    : activeSection;

  const headerTitle = caseId
    ? 'Case Detail'
    : activeSection === 'overview'
    ? 'Welfare Overview'
    : activeSection === 'active'
    ? 'Active Cases'
    : activeSection === 'resolved'
    ? 'Resolved Cases'
    : 'Profile';

  return (
    <div className="min-h-screen w-full max-w-full bg-white text-[#202938] flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Welfare office navigation"
        className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-[#E5E7EB] bg-white z-30"
      >
        <div className="border-b border-[#E5E7EB] px-5 py-4">
          <p className="font-serif text-lg font-semibold tracking-tight text-[#102340]">RAC Ally</p>
          <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#94701E]">
            Welfare Office
          </p>
        </div>

        <nav className="flex-1 space-y-0.5 px-3 py-4">
          <NavLink
            to="/welfare"
            end
            className={() =>
              `flex min-h-[42px] items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                navHighlightSection === 'overview'
                  ? 'bg-[#102340] text-white'
                  : 'text-[#697586] hover:bg-[#F7F8FA] hover:text-[#102340]'
              }`
            }
          >
            <LayoutDashboard className="h-4 w-4 text-[#C8A95B]" />
            <span>Welfare Overview</span>
          </NavLink>

          <NavLink
            to="/welfare/active"
            className={() =>
              `flex min-h-[42px] items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                navHighlightSection === 'active'
                  ? 'bg-[#102340] text-white'
                  : 'text-[#697586] hover:bg-[#F7F8FA] hover:text-[#102340]'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <FolderOpen className="h-4 w-4 text-[#C8A95B]" />
              <span>Active Cases</span>
            </span>
            <span className="tabular-nums text-xs font-semibold">{counts.active}</span>
          </NavLink>

          <NavLink
            to="/welfare/resolved"
            className={() =>
              `flex min-h-[42px] items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                navHighlightSection === 'resolved'
                  ? 'bg-[#102340] text-white'
                  : 'text-[#697586] hover:bg-[#F7F8FA] hover:text-[#102340]'
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <Archive className="h-4 w-4 text-[#C8A95B]" />
              <span>Resolved Cases</span>
            </span>
            <span className="tabular-nums text-xs font-semibold">{counts.resolved}</span>
          </NavLink>

          <NavLink
            to="/welfare/profile"
            className={() =>
              `flex min-h-[42px] items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                navHighlightSection === 'profile'
                  ? 'bg-[#102340] text-white'
                  : 'text-[#697586] hover:bg-[#F7F8FA] hover:text-[#102340]'
              }`
            }
          >
            <User className="h-4 w-4 text-[#C8A95B]" />
            <span>Profile</span>
          </NavLink>
        </nav>

        <div className="border-t border-[#E5E7EB] p-4 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C8A95B] bg-[#102340] font-serif text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#102340]">{currentUser.fullName}</p>
              <p className="truncate text-[11px] text-[#697586]">Welfare Officer</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#102340] hover:border-[#C8A95B]"
          >
            <LogOut className="h-3.5 w-3.5 text-[#94701E]" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 w-full max-w-full min-w-0 flex flex-col md:pl-60">
        <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white">
          <div className="mx-auto flex min-h-14 max-w-4xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#94701E]">
                Safe Campus
              </p>
              <h1 className="font-serif text-[clamp(1.15rem,4vw,1.35rem)] font-semibold leading-snug text-[#102340] break-words">
                {headerTitle}
              </h1>
            </div>

            <Link
              to="/welfare/profile"
              aria-label="Open welfare profile"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C8A95B] bg-[#102340] font-serif text-xs font-semibold text-white md:hidden"
            >
              {initials}
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 min-w-0 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-10 space-y-6">
          {caseId ? (
            selectedCase ? (
              <WelfareCaseDetailView
                report={selectedCase}
                backTo={detailBackTarget}
                backLabel={detailBackLabel}
                internalNotesSchemaReady={internalNotesSchemaReady}
                onUpdateStatus={updateSafetyReportStatus}
                onAddInternalNote={addSafetyReportInternalNote}
              />
            ) : (
              <div className="border-y border-[#E5E7EB] py-8 text-center space-y-3">
                <p className="font-serif text-lg font-semibold text-[#102340]">
                  Case Record Not Found
                </p>
                <p className="text-xs text-[#697586]">
                  The requested Safe Campus case could not be found.
                </p>
                <div>
                  <Link
                    to="/welfare/active"
                    className="inline-flex min-h-[42px] items-center justify-center rounded-md bg-[#102340] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1930]"
                  >
                    Return to Active Cases
                  </Link>
                </div>
              </div>
            )
          ) : activeSection === 'overview' ? (
            <div className="space-y-8 min-w-0 w-full max-w-full">
              {/* Flat 4-Column Status Counts */}
              <section
                aria-label="Case status counts"
                className="grid grid-cols-2 border-y border-[#E5E7EB] divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB] lg:grid-cols-4 min-w-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveStatusFilter('submitted');
                    navigate('/welfare/active?status=submitted');
                  }}
                  className="min-w-0 w-full p-4 text-left transition-colors hover:bg-[#F7F8FA]"
                >
                  <p className="text-xs font-medium text-[#697586]">Submitted</p>
                  <p className="mt-1.5 font-serif text-3xl font-semibold tabular-nums text-[#102340]">
                    {counts.submitted}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveStatusFilter('acknowledged');
                    navigate('/welfare/active?status=acknowledged');
                  }}
                  className="min-w-0 w-full p-4 text-left transition-colors hover:bg-[#F7F8FA]"
                >
                  <p className="text-xs font-medium text-[#697586]">Acknowledged</p>
                  <p className="mt-1.5 font-serif text-3xl font-semibold tabular-nums text-[#102340]">
                    {counts.acknowledged}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveStatusFilter('under_review');
                    navigate('/welfare/active?status=under_review');
                  }}
                  className="min-w-0 w-full p-4 text-left transition-colors hover:bg-[#F7F8FA]"
                >
                  <p className="text-xs font-medium text-[#697586]">Under Review</p>
                  <p className="mt-1.5 font-serif text-3xl font-semibold tabular-nums text-[#102340]">
                    {counts.underReview}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/welfare/resolved')}
                  className="min-w-0 w-full p-4 text-left transition-colors hover:bg-[#F7F8FA]"
                >
                  <p className="text-xs font-medium text-[#697586]">Resolved</p>
                  <p className="mt-1.5 font-serif text-3xl font-semibold tabular-nums text-emerald-700">
                    {counts.resolved}
                  </p>
                </button>
              </section>

              {/* Active Cases Summary */}
              <section className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-serif text-xl font-semibold text-[#102340]">
                      Active Cases Summary
                    </h2>
                    <p className="text-xs text-[#697586]">
                      Select any case to review Case History, Internal Notes, or update status.
                    </p>
                  </div>
                  <Link
                    to="/welfare/active"
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 text-xs font-semibold text-[#102340] underline decoration-[#C8A95B] underline-offset-4 hover:text-[#94701E]"
                  >
                    <span>All Active Cases ({counts.active})</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#94701E]" />
                  </Link>
                </div>

                {recentActivePreview.length === 0 ? (
                  <div className="border-y border-[#E5E7EB] py-8 text-center space-y-1.5">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-700" />
                    <p className="text-sm font-medium text-[#102340]">
                      No unresolved active cases.
                    </p>
                    <p className="text-xs text-[#697586]">
                      Completed cases remain archived under Resolved Cases.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {recentActivePreview.map((report) => (
                      <CompactCaseRow
                        key={report.id}
                        report={report}
                        fromSection="overview"
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : activeSection === 'active' ? (
            <div className="space-y-5 min-w-0 w-full max-w-full">
              <div className="space-y-3 border-b border-[#E5E7EB] pb-4 min-w-0">
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 min-w-0">
                  <div className="relative sm:col-span-2 lg:col-span-1 min-w-0">
                    <label htmlFor="active-search" className="sr-only">
                      Search active cases
                    </label>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#697586]" />
                    <input
                      id="active-search"
                      type="search"
                      value={activeSearch}
                      onChange={(e) => setActiveSearch(e.target.value)}
                      placeholder="Search ref ID, location..."
                      className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white pl-9 pr-3 text-sm focus:border-[#102340] focus:outline-none"
                    />
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="active-category" className="sr-only">
                      Filter by category
                    </label>
                    <select
                      id="active-category"
                      value={activeCategory}
                      onChange={(e) => setActiveCategory(e.target.value)}
                      className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      <option value="">All Categories</option>
                      {SAFETY_INCIDENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="active-status" className="sr-only">
                      Filter by active status
                    </label>
                    <select
                      id="active-status"
                      value={activeStatusFilter}
                      onChange={(e) => {
                        const val = e.target.value;
                        setActiveStatusFilter(val);
                        if (val) {
                          setSearchParams({ status: val });
                        } else {
                          setSearchParams({});
                        }
                      }}
                      className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      <option value="">All Active Statuses</option>
                      <option value="submitted">Submitted</option>
                      <option value="acknowledged">Acknowledged</option>
                      <option value="under_review">Under Review</option>
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="active-sort" className="sr-only">
                      Sort chronologically
                    </label>
                    <select
                      id="active-sort"
                      value={activeSort}
                      onChange={(e) =>
                        setActiveSort(e.target.value === 'oldest' ? 'oldest' : 'newest')
                      }
                      className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                    </select>
                  </div>
                </div>

                {(activeSearch || activeCategory || activeStatusFilter) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#697586]">
                      Showing {activeCases.length} of {counts.active} active cases
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSearch('');
                        setActiveCategory('');
                        setActiveStatusFilter('');
                        setSearchParams({});
                      }}
                      className="font-semibold text-[#102340] underline hover:text-[#94701E]"
                    >
                      Reset Filters
                    </button>
                  </div>
                )}
              </div>

              {activeCases.length === 0 ? (
                <div className="border-y border-[#E5E7EB] py-10 text-center space-y-2">
                  <Clock className="mx-auto h-6 w-6 text-[#94701E]" />
                  <p className="font-serif text-lg font-semibold text-[#102340]">
                    {counts.active === 0 ? 'No Active Cases' : 'No Matching Active Cases'}
                  </p>
                  <p className="text-xs text-[#697586]">
                    {counts.active === 0
                      ? 'All cases have been resolved and moved to Resolved Cases.'
                      : 'Adjust your search, category, or status filters.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                  {activeCases.map((report) => (
                    <CompactCaseRow key={report.id} report={report} fromSection="active" />
                  ))}
                </div>
              )}
            </div>
          ) : activeSection === 'resolved' ? (
            <div className="space-y-5 min-w-0 w-full max-w-full">
              <div className="space-y-3 border-b border-[#E5E7EB] pb-4 min-w-0">
                <div className="grid gap-2.5 sm:grid-cols-3 min-w-0">
                  <div className="relative min-w-0">
                    <label htmlFor="resolved-search" className="sr-only">
                      Search resolved cases
                    </label>
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#697586]" />
                    <input
                      id="resolved-search"
                      type="search"
                      value={resolvedSearch}
                      onChange={(e) => setResolvedSearch(e.target.value)}
                      placeholder="Search ref ID, location..."
                      className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white pl-9 pr-3 text-sm focus:border-[#102340] focus:outline-none"
                    />
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="resolved-category" className="sr-only">
                      Filter resolved cases by category
                    </label>
                    <select
                      id="resolved-category"
                      value={resolvedCategory}
                      onChange={(e) => setResolvedCategory(e.target.value)}
                      className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      <option value="">All Categories</option>
                      {SAFETY_INCIDENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label htmlFor="resolved-sort" className="sr-only">
                      Sort resolved cases chronologically
                    </label>
                    <select
                      id="resolved-sort"
                      value={resolvedSort}
                      onChange={(e) =>
                        setResolvedSort(e.target.value === 'oldest' ? 'oldest' : 'newest')
                      }
                      className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                    </select>
                  </div>
                </div>

                {(resolvedSearch || resolvedCategory) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#697586]">
                      Showing {resolvedCases.length} of {counts.resolved} resolved cases
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setResolvedSearch('');
                        setResolvedCategory('');
                      }}
                      className="font-semibold text-[#102340] underline hover:text-[#94701E]"
                    >
                      Reset Filters
                    </button>
                  </div>
                )}
              </div>

              {resolvedCases.length === 0 ? (
                <div className="border-y border-[#E5E7EB] py-10 text-center space-y-2">
                  <Archive className="mx-auto h-6 w-6 text-[#94701E]" />
                  <p className="font-serif text-lg font-semibold text-[#102340]">
                    {counts.resolved === 0 ? 'No Resolved Cases Yet' : 'No Matching Resolved Cases'}
                  </p>
                  <p className="text-xs text-[#697586]">
                    {counts.resolved === 0
                      ? 'Resolved cases appear here automatically with Case History preserved.'
                      : 'Try clearing your search or category filter.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                  {resolvedCases.map((report) => (
                    <CompactCaseRow key={report.id} report={report} fromSection="resolved" />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-8 min-w-0 w-full max-w-full">
              <section className="flex flex-col gap-4 border-b border-[#E5E7EB] pb-6 sm:flex-row sm:items-center sm:justify-between min-w-0">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#C8A95B] bg-[#102340] font-serif text-base font-semibold text-white">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-serif text-xl font-semibold text-[#102340] break-words">
                      {currentUser.fullName}
                    </h2>
                    <p className="text-xs font-semibold text-[#94701E]">
                      Designated Welfare Officer
                    </p>
                    <p className="text-xs text-[#697586] break-all">{currentUser.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-xs font-medium text-white hover:bg-[#0B1930] sm:w-auto"
                >
                  <LogOut className="h-4 w-4 text-[#C8A95B]" />
                  <span>Sign Out</span>
                </button>
              </section>

              <div className="grid gap-8 lg:grid-cols-2 min-w-0">
                <form noValidate onSubmit={handleProfileSave} className="min-w-0 w-full space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2.5 text-sm font-semibold text-[#102340]">
                    <User className="h-4 w-4 text-[#94701E]" />
                    <span>Profile Details</span>
                  </div>
                  <div>
                    <label htmlFor="wo-name" className="block text-xs font-semibold text-[#202938]">
                      Full Name <span className="text-[#94701E]">*</span>
                    </label>
                    <input
                      id="wo-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="wo-dept" className="block text-xs font-semibold text-[#202938]">
                      Department
                    </label>
                    <select
                      id="wo-dept"
                      value={deptId}
                      onChange={(e) => setDeptId(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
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
                    <label htmlFor="wo-desig" className="block text-xs font-semibold text-[#202938]">
                      Welfare Designation
                    </label>
                    <input
                      id="wo-desig"
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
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
                    className="min-h-[44px] w-full rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
                  >
                    {profileSaving ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>

                <form noValidate onSubmit={handlePasswordSubmit} className="min-w-0 w-full space-y-4">
                  <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2.5 text-sm font-semibold text-[#102340]">
                    <KeyRound className="h-4 w-4 text-[#94701E]" />
                    <span>Update Password</span>
                  </div>
                  {backendMode !== 'supabase' && (
                    <div>
                      <label htmlFor="wo-curr-pass" className="block text-xs font-semibold text-[#202938]">
                        Current Password
                      </label>
                      <input
                        id="wo-curr-pass"
                        type="password"
                        value={currPass}
                        onChange={(e) => setCurrPass(e.target.value)}
                        className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="wo-new-pass" className="block text-xs font-semibold text-[#202938]">
                      New Password (min 8 characters)
                    </label>
                    <input
                      id="wo-new-pass"
                      type="password"
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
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
                    className="min-h-[44px] w-full rounded-md border border-[#E5E7EB] bg-white px-5 py-2 text-sm font-medium text-[#102340] hover:border-[#C8A95B] disabled:opacity-60 sm:w-auto"
                  >
                    {passSaving ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Four-Section Mobile Bottom Navigation */}
      <nav
        aria-label="Welfare office mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E7EB] bg-white pb-safe md:hidden"
      >
        <div className="grid h-[58px] grid-cols-4 items-center">
          <NavLink
            to="/welfare"
            end
            className={() =>
              `flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium leading-tight text-center ${
                navHighlightSection === 'overview' ? 'text-[#102340]' : 'text-[#697586]'
              }`
            }
          >
            <LayoutDashboard className="h-4 w-4 shrink-0 text-[#94701E]" />
            <span>Overview</span>
          </NavLink>

          <NavLink
            to="/welfare/active"
            className={() =>
              `flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium leading-tight text-center ${
                navHighlightSection === 'active' ? 'text-[#102340]' : 'text-[#697586]'
              }`
            }
          >
            <FolderOpen className="h-4 w-4 shrink-0 text-[#94701E]" />
            <span>Active ({counts.active})</span>
          </NavLink>

          <NavLink
            to="/welfare/resolved"
            className={() =>
              `flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium leading-tight text-center ${
                navHighlightSection === 'resolved' ? 'text-[#102340]' : 'text-[#697586]'
              }`
            }
          >
            <Archive className="h-4 w-4 shrink-0 text-[#94701E]" />
            <span>Resolved</span>
          </NavLink>

          <NavLink
            to="/welfare/profile"
            className={() =>
              `flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium leading-tight text-center ${
                navHighlightSection === 'profile' ? 'text-[#102340]' : 'text-[#697586]'
              }`
            }
          >
            <User className="h-4 w-4 shrink-0 text-[#94701E]" />
            <span>Profile</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
};
