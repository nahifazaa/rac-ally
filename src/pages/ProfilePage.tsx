import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  KeyRound,
  LogOut,
  RotateCcw,
  Search,
  Settings,
  Shield,
  User,
} from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useApp } from '../context/AppContext';
import type { Grievance } from '../types/domain';
import { formatReportStatusLabel, getUserActivitySummary } from '../utils/workflows';

const ACADEMIC_YEARS = ['First Year', 'Second Year', 'Third Year', 'Postgraduate'];

function formatSimpleStatus(status: string): string {
  switch (status) {
    case 'pending_approval':
      return 'Pending';
    case 'claim_pending':
      return 'Under Review';
    case 'available':
      return 'Available';
    case 'reserved':
      return 'Reserved';
    case 'collected':
      return 'Collected';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'active':
      return 'Active';
    case 'open':
      return 'Open';
    case 'resolved':
      return 'Resolved';
    default:
      return status.replace('_', ' ');
  }
}

export const ProfilePage: React.FC = () => {
  const {
    backendMode,
    currentUser,
    preferences,
    departments,
    resources,
    donations,
    reservations,
    lostFoundItems,
    grievances,
    signOut,
    updateOwnProfile,
    changePassword,
    updatePreferences,
    lookupGrievanceByToken,
    resetDemoFixtures,
  } = useApp();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState<'activity' | 'account' | 'settings'>('activity');

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [deptId, setDeptId] = useState(currentUser?.departmentId || '');
  const [academicYear, setAcademicYear] = useState(currentUser?.academicYear || '');
  const [facultyDesig, setFacultyDesig] = useState(currentUser?.facultyDesignation || '');
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [tokenInput, setTokenInput] = useState('');
  const [tokenResult, setTokenResult] = useState<Grievance | null>(null);
  const [tokenErr, setTokenErr] = useState<string | null>(null);

  React.useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.fullName);
      setDeptId(currentUser.departmentId || '');
      setAcademicYear(currentUser.academicYear || '');
      setFacultyDesig(currentUser.facultyDesignation || '');
    }
  }, [currentUser]);

  const activity = useMemo(() => {
    if (!currentUser) return null;
    return getUserActivitySummary({
      userId: currentUser.id,
      resources,
      donations,
      reservations,
      lostFoundItems,
      grievances,
    });
  }, [currentUser, resources, donations, reservations, lostFoundItems, grievances]);

  const initials = (currentUser?.fullName || 'RA')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const [profileSaving, setProfileSaving] = useState(false);
  const [passSaving, setPassSaving] = useState(false);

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
      academicYear: academicYear || null,
      facultyDesignation: facultyDesig || null,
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

  const handleTokenCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokenErr(null);
    setTokenResult(null);
    if (!tokenInput.trim()) {
      setTokenErr('Please enter your tracking code to view progress.');
      return;
    }
    const res = await lookupGrievanceByToken(tokenInput);
    if (!res.ok || !res.data) {
      setTokenErr(res.error || 'No submission matched that tracking code.');
      return;
    }
    setTokenResult(res.data);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10 space-y-7">
      {/* Editorial Identity Header */}
      <section className="border-b border-[#E5E7EB] pb-6">
        {currentUser ? (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.fullName}
                  className="h-14 w-14 shrink-0 rounded-full border border-[#C8A95B] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#C8A95B] bg-[#102340] font-serif text-lg font-semibold text-white">
                  {initials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-serif text-[clamp(1.35rem,4vw,1.75rem)] font-semibold text-[#102340] break-words">
                    {currentUser.fullName}
                  </h1>
                  {currentUser.isVerifiedFaculty && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#94701E]">
                      <Award className="h-4 w-4 text-[#C8A95B]" />
                      <span>Verified Faculty</span>
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-[#697586]">
                  {currentUser.departmentName || 'Campus Member'}
                  {currentUser.academicYear ? ` · ${currentUser.academicYear}` : ''}
                  {currentUser.facultyDesignation ? ` · ${currentUser.facultyDesignation}` : ''}
                </p>
                <p className="mt-0.5 break-all text-xs text-[#697586]">{currentUser.email}</p>
              </div>
            </div>

            <div className="flex flex-col items-stretch gap-2.5 sm:shrink-0 sm:flex-row sm:items-center">
              {currentUser.roles.includes('admin') && (
                <Link
                  to="/admin"
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] px-3.5 py-2 text-xs font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
                >
                  <Shield className="h-3.5 w-3.5 text-[#94701E]" />
                  <span>Administration</span>
                </Link>
              )}
              {currentUser.roles.includes('welfare_officer') && (
                <Link
                  to="/welfare"
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-md bg-[#102340] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0B1930] sm:w-auto"
                >
                  <Shield className="h-3.5 w-3.5 text-[#C8A95B]" />
                  <span>Welfare Overview</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#102340] transition-colors hover:border-[#C8A95B] sm:w-auto"
              >
                <LogOut className="h-3.5 w-3.5 text-[#94701E]" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="font-serif text-2xl font-semibold text-[#102340]">
                Profile &amp; Settings
              </h1>
              <p className="mt-1 text-sm text-[#697586]">
                Sign in with your college account to manage uploads, book reservations, and preferences.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                to="/login"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] sm:w-auto"
              >
                Campus Login
              </Link>
              <Link
                to="/admin-login"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md border border-[#E5E7EB] px-4 py-2 text-sm font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
              >
                Institutional Login
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Flat Underline Section Tabs */}
      <div
        role="tablist"
        aria-label="Profile sections"
        className="flex items-center gap-2 border-b border-[#E5E7EB]"
      >
        <button
          role="tab"
          type="button"
          aria-selected={activeSection === 'activity'}
          onClick={() => setActiveSection('activity')}
          className={`min-h-[42px] border-b-2 px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
            activeSection === 'activity'
              ? 'border-[#102340] text-[#102340]'
              : 'border-transparent text-[#697586] hover:text-[#102340]'
          }`}
        >
          My Activity
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={activeSection === 'account'}
          onClick={() => setActiveSection('account')}
          className={`min-h-[42px] border-b-2 px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
            activeSection === 'account'
              ? 'border-[#102340] text-[#102340]'
              : 'border-transparent text-[#697586] hover:text-[#102340]'
          }`}
        >
          Account
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={activeSection === 'settings'}
          onClick={() => setActiveSection('settings')}
          className={`min-h-[42px] border-b-2 px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${
            activeSection === 'settings'
              ? 'border-[#102340] text-[#102340]'
              : 'border-transparent text-[#697586] hover:text-[#102340]'
          }`}
        >
          Settings
        </button>
      </div>

      {/* SECTION: MY ACTIVITY */}
      {activeSection === 'activity' && (
        <div className="space-y-8">
          <section className="border-b border-[#E5E7EB] pb-6">
            <h2 className="font-serif text-lg font-semibold text-[#102340]">
              Track Report with Private Code
            </h2>
            <p className="mt-1 text-xs text-[#697586]">
              Anonymous reports never appear under your profile. Enter your tracking code to check progress privately.
            </p>
            <form noValidate onSubmit={handleTokenCheck} className="mt-3 flex flex-col gap-2.5 sm:max-w-md sm:flex-row">
              <input
                type="text"
                aria-label="Private report tracking code"
                value={tokenInput}
                onChange={(e) => {
                  setTokenInput(e.target.value);
                  setTokenErr(null);
                }}
                placeholder="Enter tracking code"
                className="w-full flex-1 min-w-0 min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-xs uppercase focus:border-[#102340] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white sm:w-auto"
              >
                <Search className="h-3.5 w-3.5 text-[#C8A95B]" />
                <span>Track</span>
              </button>
            </form>
            {tokenErr && (
              <p role="alert" className="mt-2 text-xs font-medium text-red-700">
                {tokenErr}
              </p>
            )}
            {tokenResult && (
              <div className="mt-4 space-y-1.5 border-l-2 border-[#C8A95B] bg-[#F7F8FA] px-4 py-3 text-xs">
                <p className="font-semibold text-[#102340]">
                  {tokenResult.subject} · {formatReportStatusLabel(tokenResult.status)}
                </p>
                <p className="text-[#697586]">Responsible Office: {tokenResult.assignedOffice}</p>
                {tokenResult.updates.map((u) => (
                  <p key={u.id} className="text-[#697586]">
                    <strong className="text-[#102340]">{formatReportStatusLabel(u.status)}:</strong> {u.note}
                  </p>
                ))}
              </div>
            )}
          </section>

          {currentUser && activity && (
            <div className="grid gap-8 md:grid-cols-2">
              <section className="space-y-3">
                <h2 className="font-serif text-lg font-semibold text-[#102340]">
                  Book Bank Reservations ({activity.myReservations.length})
                </h2>
                {activity.myReservations.length === 0 ? (
                  <p className="border-t border-[#E5E7EB] pt-3 text-sm text-[#697586]">
                    No active reservations.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {activity.myReservations.map((r) => (
                      <li key={r.id} className="py-3 text-sm">
                        <p className="font-medium text-[#102340]">{r.donationTitle}</p>
                        <p className="mt-0.5 font-mono text-xs text-[#94701E]">
                          Code: {r.collectionCode} · {formatSimpleStatus(r.status)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-3">
                <h2 className="font-serif text-lg font-semibold text-[#102340]">
                  Book Contributions ({activity.myDonations.length})
                </h2>
                {activity.myDonations.length === 0 ? (
                  <p className="border-t border-[#E5E7EB] pt-3 text-sm text-[#697586]">
                    No book contributions submitted yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {activity.myDonations.map((d) => (
                      <li key={d.id} className="py-3 text-sm">
                        <p className="font-medium text-[#102340]">{d.title}</p>
                        <p className="mt-0.5 text-xs text-[#697586]">
                          {d.departmentName} · {formatSimpleStatus(d.status)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-3">
                <h2 className="font-serif text-lg font-semibold text-[#102340]">
                  Academic Uploads ({activity.myUploads.length})
                </h2>
                {activity.myUploads.length === 0 ? (
                  <p className="border-t border-[#E5E7EB] pt-3 text-sm text-[#697586]">
                    No academic uploads yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {activity.myUploads.map((u) => (
                      <li key={u.id} className="py-3 text-sm">
                        <p className="font-medium text-[#102340]">{u.title}</p>
                        <p className="mt-0.5 text-xs text-[#697586]">
                          {u.subject} · {u.contributorLabel} · {formatSimpleStatus(u.status)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-3">
                <h2 className="font-serif text-lg font-semibold text-[#102340]">
                  Lost &amp; Found Reports ({activity.myLostFound.length})
                </h2>
                {activity.myLostFound.length === 0 ? (
                  <p className="border-t border-[#E5E7EB] pt-3 text-sm text-[#697586]">
                    No Lost &amp; Found reports submitted yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {activity.myLostFound.map((lf) => (
                      <li key={lf.id} className="py-3 text-sm">
                        <p className="font-medium text-[#102340]">{lf.itemName}</p>
                        <p className="mt-0.5 text-xs text-[#697586]">
                          {lf.reportType === 'found' ? 'Found' : 'Lost'} · {formatSimpleStatus(lf.status)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-3 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-lg font-semibold text-[#102340]">
                      My Reports ({activity.myConfidentialGrievances.length})
                    </h2>
                    <p className="mt-0.5 text-xs text-[#697586]">
                      Confidential concerns linked to your account.
                    </p>
                  </div>
                  <Link
                    to="/support?view=raise"
                    className="text-xs font-semibold text-[#102340] underline decoration-[#C8A95B] underline-offset-4 hover:text-[#94701E]"
                  >
                    Raise a Concern
                  </Link>
                </div>

                {activity.myConfidentialGrievances.length === 0 ? (
                  <p className="border-t border-[#E5E7EB] pt-3 text-sm text-[#697586]">
                    You have no confidential reports on file.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {activity.myConfidentialGrievances.map((g) => (
                      <article key={g.id} className="space-y-2 py-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium text-[#94701E]">{g.category}</p>
                            <h3 className="font-serif text-base font-semibold text-[#102340]">
                              {g.subject}
                            </h3>
                          </div>
                          <span className="text-xs font-semibold text-[#102340]">
                            {formatReportStatusLabel(g.status)}
                          </span>
                        </div>
                        <p className="text-xs text-[#697586]">
                          Responsible Office: <span className="font-medium text-[#202938]">{g.assignedOffice}</span> ·{' '}
                          <span className="tabular-nums">
                            {new Date(g.createdAt).toLocaleDateString()}
                          </span>
                        </p>
                        {g.updates.length > 0 && (
                          <ol className="space-y-1 border-l-2 border-[#E5E7EB] pl-3 text-xs">
                            {g.updates.map((u) => (
                              <li key={u.id} className="flex flex-wrap items-baseline justify-between gap-2">
                                <span>
                                  <strong className="text-[#102340]">
                                    {formatReportStatusLabel(u.status)}:
                                  </strong>{' '}
                                  <span className="text-[#202938]">{u.note}</span>
                                </span>
                                <span className="tabular-nums text-[#697586]">
                                  {new Date(u.createdAt).toLocaleDateString()}
                                </span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* SECTION: ACCOUNT */}
      {activeSection === 'account' && (
        <div className="grid gap-8 md:grid-cols-2">
          {!currentUser ? (
            <div className="border-y border-[#E5E7EB] py-6 text-sm text-[#697586] md:col-span-2">
              Sign in via <Link to="/login" className="font-semibold text-[#102340] underline">Campus Login</Link> to edit your profile or update your password.
            </div>
          ) : (
            <>
              <form noValidate onSubmit={handleProfileSave} className="min-w-0 space-y-4">
                <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2.5 text-sm font-semibold text-[#102340]">
                  <User className="h-4 w-4 text-[#94701E]" />
                  <span>Profile Details</span>
                </div>
                <p className="text-xs text-[#697586]">
                  Roles and verification status are managed by college administration.
                </p>

                <div>
                  <label htmlFor="prof-name" className="block text-xs font-semibold text-[#202938]">
                    Full Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="prof-dept" className="block text-xs font-semibold text-[#202938]">
                    Department
                  </label>
                  <select
                    id="prof-dept"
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

                {currentUser.roles.includes('faculty') ? (
                  <div>
                    <label htmlFor="prof-desig" className="block text-xs font-semibold text-[#202938]">
                      Faculty Designation
                    </label>
                    <input
                      id="prof-desig"
                      type="text"
                      value={facultyDesig}
                      onChange={(e) => setFacultyDesig(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="prof-year" className="block text-xs font-semibold text-[#202938]">
                      Academic Year
                    </label>
                    <select
                      id="prof-year"
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      <option value="">Select year</option>
                      {ACADEMIC_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {profileMsg && (
                  <p role={profileMsg.type === 'err' ? 'alert' : 'status'} className={`text-xs font-medium ${profileMsg.type === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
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

              <form noValidate onSubmit={handlePasswordSubmit} className="min-w-0 space-y-4">
                <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2.5 text-sm font-semibold text-[#102340]">
                  <KeyRound className="h-4 w-4 text-[#94701E]" />
                  <span>Change Password</span>
                </div>

                {backendMode !== 'supabase' && (
                  <div>
                    <label htmlFor="curr-pass" className="block text-xs font-semibold text-[#202938]">
                      Current Password
                    </label>
                    <input
                      id="curr-pass"
                      type="password"
                      value={currPass}
                      onChange={(e) => setCurrPass(e.target.value)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="new-pass" className="block text-xs font-semibold text-[#202938]">
                    New Password (min 8 characters)
                  </label>
                  <input
                    id="new-pass"
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  />
                </div>

                {passMsg && (
                  <p role={passMsg.type === 'err' ? 'alert' : 'status'} className={`text-xs font-medium ${passMsg.type === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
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
            </>
          )}
        </div>
      )}

      {/* SECTION: SETTINGS */}
      {activeSection === 'settings' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2.5 text-sm font-semibold text-[#102340]">
              <Settings className="h-4 w-4 text-[#94701E]" />
              <span>Preferences &amp; Accessibility</span>
            </div>

            <div className="divide-y divide-[#E5E7EB] border-b border-[#E5E7EB]">
              <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium text-[#102340]">Reduced Motion</p>
                  <p className="text-xs text-[#697586]">
                    Minimizes motion and transitions across the app.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.reducedMotion}
                  onChange={(e) => updatePreferences({ reducedMotion: e.target.checked })}
                  className="h-5 w-5 rounded border-[#E5E7EB] text-[#102340]"
                />
              </label>

              {currentUser && (
                <>
                  <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-[#102340]">Resource Review Updates</p>
                      <p className="text-xs text-[#697586]">
                        Preference for academic upload approval status notices.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.notifyResourceUpdates}
                      onChange={(e) =>
                        updatePreferences({ notifyResourceUpdates: e.target.checked })
                      }
                      className="h-5 w-5 rounded border-[#E5E7EB] text-[#102340]"
                    />
                  </label>

                  <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-[#102340]">Book Bank Pickup Notices</p>
                      <p className="text-xs text-[#697586]">
                        Preference for Book Bank reservation coordination updates.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.notifyBookReservations}
                      onChange={(e) =>
                        updatePreferences({ notifyBookReservations: e.target.checked })
                      }
                      className="h-5 w-5 rounded border-[#E5E7EB] text-[#102340]"
                    />
                  </label>
                </>
              )}
            </div>
          </section>

          <section className="space-y-3 border-b border-[#E5E7EB] pb-6">
            <h2 className="font-serif text-lg font-semibold text-[#102340]">
              Install App
            </h2>
            <p className="max-w-xl text-sm text-[#697586]">
              Install RAC Ally on Android, iOS, or desktop for direct campus access. Private records and confidential reports are never stored offline.
            </p>
            <div className="pt-1">
              <PWAInstallButton />
            </div>
          </section>

          <section className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-semibold text-[#102340]">
                RAC Ally
              </h2>
              <p className="mt-0.5 text-xs text-[#697586]">
                Student Welfare &amp; Campus Commons
              </p>
            </div>
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              {backendMode === 'preview_demo' && (
                <button
                  type="button"
                  onClick={resetDemoFixtures}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#94701E]" />
                  <span>Reset Sample Data</span>
                </button>
              )}
              {currentUser && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B1930] sm:w-auto"
                >
                  <LogOut className="h-3.5 w-3.5 text-[#C8A95B]" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
