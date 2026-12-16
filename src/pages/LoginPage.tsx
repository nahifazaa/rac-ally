import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
} from 'lucide-react';
import {
  ArchLineIllustration,
  GeometricTessellationPattern,
  GoldOrnamentalRule,
} from '../components/ArchMotifs';
import { useApp } from '../context/AppContext';
import { getDefaultWorkspaceForRoles } from '../utils/workflows';

export const LoginPage: React.FC<{ portal: 'campus' | 'admin' }> = ({ portal }) => {
  const {
    backendMode,
    currentUser,
    authError,
    clearAuthError,
    isPasswordRecovery,
    signIn,
    requestPasswordRecovery,
    completePasswordRecovery,
  } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [persistSession, setPersistSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySent, setRecoverySent] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const isAdminPortal = portal === 'admin';
  const supabaseReady = backendMode === 'supabase';
  const displayError = error || authError;

  if (currentUser && !isPasswordRecovery) {
    return <Navigate to={getDefaultWorkspaceForRoles(currentUser.roles)} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    clearAuthError();

    if (!supabaseReady) {
      setError('Campus authentication is not connected in this environment.');
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid institutional email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    const res = await signIn(email, password, portal, persistSession);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Unable to verify institutional credentials.');
      return;
    }

    const roles = res.data?.roles || ['student'];
    navigate(getDefaultWorkspaceForRoles(roles), { replace: true });
  };

  const handleRequestRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setRecoverySent(null);

    if (!supabaseReady) {
      setError('Password recovery is currently unavailable.');
      return;
    }

    const targetEmail = (recoveryEmail || email).trim();
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setError('Please enter a valid institutional email address.');
      return;
    }

    setSubmitting(true);
    const res = await requestPasswordRecovery(targetEmail);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Unable to send password recovery email.');
      return;
    }

    setRecoverySent(
      'If an institutional account matches that address, a password recovery link has been sent.'
    );
  };

  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    const res = await completePasswordRecovery(newPassword);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Unable to update password.');
      return;
    }
    navigate('/', { replace: true });
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between bg-white text-[#202938]">
      <div className="pointer-events-none absolute inset-0 opacity-60">
        <GeometricTessellationPattern id={`login-girih-${portal}`} opacity={0.07} />
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Editorial Introduction Column */}
          <section className="min-w-0 space-y-5 lg:col-span-6">
            <div className="space-y-2">
              <p
                lang="ar"
                dir="rtl"
                className="inline-block font-serif text-2xl font-normal text-[#94701E] sm:text-3xl"
              >
                أهلاً وسهلاً
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-serif text-xl font-semibold tracking-tight text-[#102340]">
                  RAC Ally
                </span>
                <span aria-hidden="true" className="h-3.5 w-px bg-[#C8A95B]" />
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#697586]">
                  {isAdminPortal ? 'Institutional Access' : 'Campus Portal'}
                </span>
              </div>
            </div>

            <h1 className="font-serif text-[clamp(1.65rem,4.5vw,2.35rem)] font-semibold leading-[1.15] tracking-tight text-[#102340] [text-wrap:balance]">
              {isAdminPortal
                ? 'Administration & Welfare Desk'
                : 'Your campus. Your community. Your ally.'}
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-[#697586]">
              {isAdminPortal
                ? 'Sign in with your assigned staff credentials to open College Administration or Student Welfare case review.'
                : 'Sign in with your college credentials to access Academic Resources, Book Bank, Lost & Found, and Student Support.'}
            </p>

            <GoldOrnamentalRule className="max-w-xs" />

            {!isAdminPortal ? (
              <div className="hidden max-w-sm pt-2 lg:block">
                <div className="overflow-hidden rounded-t-[160px] rounded-b-sm border border-[#E5E7EB]">
                  <img
                    src="/src/assets/images/hero_arch_courtyard_1797428873704.jpg"
                    alt="Sunlit limestone and navy pointed arch colonnade in a quiet campus courtyard"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>
            ) : (
              <div className="hidden max-w-sm items-center gap-5 border-t border-[#E5E7EB] pt-5 lg:flex">
                <ArchLineIllustration className="h-16 w-20 shrink-0 opacity-85" />
                <p className="text-xs leading-relaxed text-[#697586]">
                  Your assigned role opens either College Administration or the designated Welfare Office directly upon sign-in.
                </p>
              </div>
            )}
          </section>

          {/* Clean Flat Sign-In Panel */}
          <section className="min-w-0 lg:col-span-6">
            <div className="mx-auto max-w-md rounded-sm border border-[#E5E7EB] border-t-2 border-t-[#C8A95B] bg-white p-6 sm:p-8">
              <div className="space-y-6">
                <div className="space-y-1 border-b border-[#E5E7EB] pb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#94701E]">
                    {isAdminPortal ? 'Authorized Staff' : 'Students & Verified Faculty'}
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#102340]">
                    {isPasswordRecovery
                      ? 'Set New Password'
                      : recoveryMode
                      ? 'Password Recovery'
                      : isAdminPortal
                      ? 'Institutional Login'
                      : 'Campus Login'}
                  </h2>
                </div>

                {!supabaseReady && (
                  <div
                    role="status"
                    className="border-l-2 border-[#C8A95B] bg-[#F7F8FA] px-4 py-3 text-xs leading-relaxed text-[#697586]"
                  >
                    <p className="font-semibold text-[#102340]">Institutional Sign-In Unavailable</p>
                    <p className="mt-1">
                      Authentication is not configured in this environment. Please contact your college administrator.
                    </p>
                  </div>
                )}

                {isPasswordRecovery ? (
                  <form noValidate onSubmit={handleCompleteRecovery} className="space-y-4">
                    <div>
                      <label htmlFor="recovery-new-password" className="block text-xs font-semibold text-[#202938]">
                        New Password
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          id="recovery-new-password"
                          type={showNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 8 characters"
                          className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white pl-3.5 pr-11 py-2 text-sm text-[#202938] focus:border-[#102340] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-1 my-auto flex h-9 w-9 items-center justify-center rounded-md text-[#697586] hover:text-[#102340]"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="recovery-confirm-password" className="block text-xs font-semibold text-[#202938]">
                        Confirm Password
                      </label>
                      <input
                        id="recovery-confirm-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="mt-1.5 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm text-[#202938] focus:border-[#102340] focus:outline-none"
                      />
                    </div>

                    {displayError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 border-l-2 border-red-600 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-800"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{displayError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B1930] disabled:opacity-60"
                    >
                      <KeyRound className="h-4 w-4 text-[#C8A95B]" />
                      <span>{submitting ? 'Updating password...' : 'Save Password & Enter'}</span>
                    </button>
                  </form>
                ) : recoveryMode ? (
                  <form noValidate onSubmit={handleRequestRecovery} className="space-y-4">
                    <p className="text-xs leading-relaxed text-[#697586]">
                      Enter your institutional email address to receive a password reset link.
                    </p>
                    <div>
                      <label htmlFor="recovery-email" className="block text-xs font-semibold text-[#202938]">
                        Institutional Email
                      </label>
                      <input
                        id="recovery-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="name@college.edu"
                        className="mt-1.5 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm text-[#202938] placeholder:text-[#697586]/65 focus:border-[#102340] focus:outline-none"
                      />
                    </div>

                    {displayError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 border-l-2 border-red-600 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-800"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{displayError}</span>
                      </div>
                    )}

                    {recoverySent && (
                      <div
                        role="status"
                        className="flex items-start gap-2.5 border-l-2 border-emerald-600 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <span>{recoverySent}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || !supabaseReady}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B1930] disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      <span>{submitting ? 'Sending recovery link...' : 'Send Recovery Link'}</span>
                      <ArrowRight className="h-4 w-4 text-[#C8A95B]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryMode(false);
                        setError(null);
                        setRecoverySent(null);
                      }}
                      className="w-full py-2 text-center text-xs font-medium text-[#697586] hover:text-[#102340]"
                    >
                      Back to sign in
                    </button>
                  </form>
                ) : (
                  <form noValidate onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="auth-email" className="block text-xs font-semibold text-[#202938]">
                        Institutional Email
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@college.edu"
                        className="mt-1.5 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm text-[#202938] placeholder:text-[#697586]/65 focus:border-[#102340] focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="auth-password" className="block text-xs font-semibold text-[#202938]">
                          Password
                        </label>
                        {supabaseReady && (
                          <button
                            type="button"
                            onClick={() => {
                              setRecoveryEmail(email);
                              setRecoveryMode(true);
                              setError(null);
                            }}
                            className="inline-flex min-h-[36px] items-center text-xs font-medium text-[#94701E] hover:text-[#102340]"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative mt-1.5">
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white pl-3.5 pr-11 py-2 text-sm text-[#202938] placeholder:text-[#697586]/65 focus:border-[#102340] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute inset-y-0 right-1 my-auto flex h-9 w-9 items-center justify-center rounded-md text-[#697586] transition-colors hover:text-[#102340]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#697586]">
                        <input
                          type="checkbox"
                          checked={persistSession}
                          onChange={(e) => setPersistSession(e.target.checked)}
                          className="h-4 w-4 rounded border-[#E5E7EB] text-[#102340] focus:ring-[#94701E]"
                        />
                        <span>Keep me signed in</span>
                      </label>
                    </div>

                    {displayError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 border-l-2 border-red-600 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-800"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{displayError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || !supabaseReady}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B1930] disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      <span>
                        {submitting
                          ? 'Signing in...'
                          : !supabaseReady
                          ? 'Sign-In Unavailable'
                          : isAdminPortal
                          ? 'Sign In to Staff Portal'
                          : 'Sign In to Campus'}
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#C8A95B]" />
                    </button>
                  </form>
                )}

                <div className="border-t border-[#E5E7EB] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#697586]">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
                    {isAdminPortal ? 'Student or faculty member?' : 'Institutional staff?'}
                  </span>
                  {isAdminPortal ? (
                    <Link
                      to="/login"
                      className="inline-flex min-h-[40px] items-center font-medium text-[#102340] underline decoration-[#C8A95B] underline-offset-4 hover:text-[#94701E]"
                    >
                      Campus Login
                    </Link>
                  ) : (
                    <Link
                      to="/admin-login"
                      className="inline-flex min-h-[40px] items-center font-medium text-[#697586] underline decoration-[#E5E7EB] underline-offset-4 transition-colors hover:text-[#102340] hover:decoration-[#C8A95B]"
                    >
                      Institutional Login
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="relative z-10 border-t border-[#E5E7EB] bg-white px-4 py-4 text-center text-[11px] text-[#697586]">
        RAC Ally · Private Institutional Student Welfare &amp; Commons Platform
      </footer>
    </div>
  );
};
