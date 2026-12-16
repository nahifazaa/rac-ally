import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  HeartHandshake,
  Mail,
  MessageSquarePlus,
  Phone,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { GoldOrnamentalRule } from '../components/ArchMotifs';
import { useApp } from '../context/AppContext';
import type { Grievance, GrievanceCategory, SafetyReport } from '../types/domain';
import { sanitizeExternalUrl } from '../utils/security';
import {
  CONCERN_CATEGORIES,
  filterContactsForGuidance,
  formatReportStatusLabel,
  getDefaultOfficeForConcernCategory,
  PREDEFINED_SAFETY_SCENARIOS,
  validateConcernForm,
  type ConcernValidationErrors,
} from '../utils/workflows';

type SupportView = 'hub' | 'raise' | 'safe-campus' | 'track' | 'guidance' | 'contacts';

const CONTACT_GROUP_LABELS: Record<string, string> = {
  college_office: 'College Office',
  anti_ragging: 'Anti-Ragging Committee',
  welfare_officers: 'Student Welfare Officers',
  counsellors: 'Counselling & Well-Being',
  department_contacts: 'Department Coordinators',
  external_helplines: 'External Helplines',
};

const VALID_VIEWS: SupportView[] = ['hub', 'raise', 'safe-campus', 'track', 'guidance', 'contacts'];

export const SupportPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentUser,
    contacts,
    submitGrievance,
    lookupGrievanceByToken,
    submitSafetyReport,
    lookupSafetyReportByToken,
  } = useApp();

  const paramView = searchParams.get('view') as SupportView | null;
  const activeView: SupportView = paramView && VALID_VIEWS.includes(paramView) ? paramView : 'hub';

  const openView = (view: SupportView) => {
    if (view === 'hub') {
      setSearchParams({});
    } else {
      setSearchParams({ view });
    }
  };

  const [gCategory, setGCategory] = useState<string>('');
  const [gSubject, setGSubject] = useState('');
  const [gLocation, setGLocation] = useState('');
  const [gDescription, setGDescription] = useState('');
  const [gAnonymous, setGAnonymous] = useState(true);
  const [gSubmitting, setGSubmitting] = useState(false);
  const [gFieldErrors, setGFieldErrors] = useState<ConcernValidationErrors>({});
  const [gSubmitError, setGSubmitError] = useState<string | null>(null);
  const [confirmedConcern, setConfirmedConcern] = useState<{
    token: string;
    subject: string;
    office: string;
    isAnonymous: boolean;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const [selectedScenarioId, setSelectedScenarioId] = useState(PREDEFINED_SAFETY_SCENARIOS[0].id);
  const [sAnonymous, setSAnonymous] = useState(true);
  const [sSubmitting, setSSubmitting] = useState(false);
  const [sError, setSError] = useState<string | null>(null);
  const [confirmedSafety, setConfirmedSafety] = useState<{
    token: string;
    scenarioTitle: string;
  } | null>(null);
  const [copiedSafetyToken, setCopiedSafetyToken] = useState(false);

  const [trackInput, setTrackInput] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedGrievance, setTrackedGrievance] = useState<Grievance | null>(null);
  const [trackedSafety, setTrackedSafety] = useState<SafetyReport | null>(null);

  useEffect(() => {
    setCopiedToken(false);
    setCopiedSafetyToken(false);
  }, [activeView]);

  const nationalPortalHref = sanitizeExternalUrl('https://www.antiragging.in/') || '#';
  const intendedOffice = gCategory ? getDefaultOfficeForConcernCategory(gCategory) : null;

  const copyText = async (value: string, setter: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(value);
      setter(true);
      window.setTimeout(() => setter(false), 2500);
    } catch {
      setter(false);
    }
  };

  const handleGrievanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gSubmitting) return;
    setGSubmitError(null);

    const validation = validateConcernForm({
      category: gCategory,
      subject: gSubject,
      description: gDescription,
    });
    if (Object.keys(validation).length > 0) {
      setGFieldErrors(validation);
      return;
    }
    setGFieldErrors({});

    setGSubmitting(true);
    const res = await submitGrievance({
      category: gCategory as GrievanceCategory,
      subject: gSubject,
      location: gLocation,
      description: gDescription,
      isAnonymous: gAnonymous,
    });
    setGSubmitting(false);

    if (!res.ok || !res.data) {
      setGSubmitError(res.error || 'Unable to submit your concern right now.');
      return;
    }

    setConfirmedConcern({
      token: res.data.trackingToken,
      subject: gSubject.trim(),
      office: res.data.assignedOffice,
      isAnonymous: gAnonymous,
    });
    setGCategory('');
    setGSubject('');
    setGLocation('');
    setGDescription('');
  };

  const handleSafetyScenarioSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sSubmitting) return;
    setSError(null);
    const scenario =
      PREDEFINED_SAFETY_SCENARIOS.find((s) => s.id === selectedScenarioId) ||
      PREDEFINED_SAFETY_SCENARIOS[0];

    setSSubmitting(true);
    const res = await submitSafetyReport({
      incidentType: scenario.incidentType,
      summary: scenario.summary,
      location: scenario.location,
      incidentDate: new Date().toISOString().slice(0, 10),
      isAnonymous: sAnonymous,
    });
    setSSubmitting(false);

    if (!res.ok || !res.data) {
      setSError(res.error || 'Unable to record this safety report.');
      return;
    }

    setConfirmedSafety({
      token: res.data.trackingToken,
      scenarioTitle: scenario.title,
    });
  };

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trackLoading) return;
    setTrackError(null);
    setTrackedGrievance(null);
    setTrackedSafety(null);

    const cleaned = trackInput.trim();
    if (!cleaned) {
      setTrackError('Please enter the tracking code provided when your report was submitted.');
      return;
    }

    setTrackLoading(true);
    if (cleaned.toUpperCase().startsWith('SAFE-')) {
      const sRes = await lookupSafetyReportByToken(cleaned);
      setTrackLoading(false);
      if (!sRes.ok || !sRes.data) {
        setTrackError(sRes.error || 'No report matched that tracking code.');
        return;
      }
      setTrackedSafety(sRes.data);
      return;
    }

    const gRes = await lookupGrievanceByToken(cleaned);
    if (gRes.ok && gRes.data) {
      setTrackLoading(false);
      setTrackedGrievance(gRes.data);
      return;
    }

    const fallbackSafety = await lookupSafetyReportByToken(cleaned);
    setTrackLoading(false);
    if (fallbackSafety.ok && fallbackSafety.data) {
      setTrackedSafety(fallbackSafety.data);
      return;
    }

    setTrackError(gRes.error || 'No report matched that tracking code.');
  };

  const navOptions: {
    id: Exclude<SupportView, 'hub'>;
    title: string;
    summary: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'raise',
      title: 'Raise a Concern',
      summary: 'Report campus facilities, academic support, accessibility, or hygiene concerns.',
      icon: MessageSquarePlus,
    },
    {
      id: 'safe-campus',
      title: 'Safe Campus',
      summary: 'Welfare preview intake and direct link to the National Anti-Ragging Portal.',
      icon: ShieldAlert,
    },
    {
      id: 'track',
      title: 'Track My Report',
      summary: 'Check the assigned office, status, and timeline using your private tracking code.',
      icon: Search,
    },
    {
      id: 'guidance',
      title: 'Care & Guidance',
      summary: 'Guidance on academic support, student well-being, and college offices.',
      icon: HeartHandshake,
    },
    {
      id: 'contacts',
      title: 'Important Contacts',
      summary: 'College offices, welfare officers, department coordinators, and helplines.',
      icon: Phone,
    },
  ];

  const academicContacts = filterContactsForGuidance(contacts, ['department_contacts', 'college_office']);
  const wellbeingContacts = filterContactsForGuidance(contacts, ['counsellors', 'welfare_officers']);
  const campusGuidanceContacts = filterContactsForGuidance(contacts, ['anti_ragging', 'external_helplines']);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10 space-y-7">
      <header className="border-b border-[#E5E7EB] pb-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#94701E]">
          Student Welfare &amp; Support
        </p>
        <h1 className="mt-1.5 font-serif text-[clamp(1.6rem,4vw,2.15rem)] font-semibold text-[#102340] [text-wrap:balance]">
          You are not alone.
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#697586]">
          Raise campus concerns, check report progress, and reach verified college offices. RAC Ally does not replace emergency services.
        </p>

        {activeView !== 'hub' && (
          <div className="mt-5 flex flex-col gap-3 border-t border-[#E5E7EB] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => openView('hub')}
              className="inline-flex min-h-[40px] w-fit items-center gap-1.5 text-xs font-medium text-[#102340] hover:text-[#94701E]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
              <span>All Support Options</span>
            </button>

            <nav aria-label="Support sections" className="flex flex-wrap gap-x-4 gap-y-1">
              {navOptions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openView(item.id)}
                  className={`min-h-[38px] border-b-2 px-1 py-1 text-xs font-medium transition-colors ${
                    activeView === item.id
                      ? 'border-[#102340] text-[#102340]'
                      : 'border-transparent text-[#697586] hover:text-[#102340]'
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </nav>
          </div>
        )}
      </header>

      {/* HUB VIEW: Clean Divider List */}
      {activeView === 'hub' && (
        <section aria-label="Support options" className="divide-y divide-[#E5E7EB] border-b border-[#E5E7EB]">
          {navOptions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openView(item.id)}
                className="group flex w-full items-center justify-between gap-4 py-5 text-left transition-colors hover:bg-[#F7F8FA]/60 focus:outline-none"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#94701E]" />
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-serif text-xl font-semibold text-[#102340] group-hover:text-[#94701E]">
                      {item.title}
                    </h2>
                    <p className="text-sm text-[#697586]">{item.summary}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#697586] transition-transform group-hover:translate-x-0.5 group-hover:text-[#102340]" />
              </button>
            );
          })}
        </section>
      )}

      {/* VIEW 1: RAISE A CONCERN */}
      {activeView === 'raise' && (
        <section aria-labelledby="raise-heading" className="max-w-3xl space-y-6">
          <div>
            <h2 id="raise-heading" className="font-serif text-2xl font-semibold text-[#102340]">
              Raise a Concern
            </h2>
            <p className="mt-1 text-sm text-[#697586]">
              Share facility issues, academic support needs, or campus feedback.
            </p>
          </div>

          {confirmedConcern ? (
            <div role="status" className="space-y-5 border-y border-[#C8A95B] py-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#94701E]" />
                <div className="min-w-0">
                  <h3 className="font-serif text-xl font-semibold text-[#102340]">
                    Concern submitted
                  </h3>
                  <p className="mt-1 text-sm text-[#697586]">
                    Save your tracking code to follow updates privately.
                  </p>
                </div>
              </div>

              <div className="border-l-2 border-[#C8A95B] bg-[#F7F8FA] p-4 space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#697586]">
                  Tracking Code
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <code className="break-all font-mono text-lg font-semibold tracking-wide text-[#102340]">
                    {confirmedConcern.token}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(confirmedConcern.token, setCopiedToken)}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
                  >
                    {copiedToken ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#94701E]" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-[#697586]">
                  Keep this code safe; tracking codes cannot be recovered later.
                </p>
              </div>

              <dl className="grid gap-3 border-t border-[#E5E7EB] pt-4 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-xs text-[#697586]">Subject</dt>
                  <dd className="mt-0.5 font-medium text-[#102340] break-words">{confirmedConcern.subject}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-[#697586]">Routed To</dt>
                  <dd className="mt-0.5 font-medium text-[#102340] break-words">{confirmedConcern.office}</dd>
                </div>
              </dl>

              {!confirmedConcern.isAnonymous && (
                <p className="text-xs text-[#697586]">
                  This confidential submission also appears under{' '}
                  <Link to="/profile" className="font-semibold text-[#102340] underline">
                    Profile → My Reports
                  </Link>
                  .
                </p>
              )}

              <div className="flex flex-col gap-3 pt-1 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setTrackInput(confirmedConcern.token);
                    openView('track');
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] sm:w-auto"
                >
                  <Search className="h-4 w-4 text-[#C8A95B]" />
                  <span>Track Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmedConcern(null)}
                  className="min-h-[44px] w-full rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
                >
                  Submit Another Concern
                </button>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={handleGrievanceSubmit} className="space-y-5 border-t border-[#E5E7EB] pt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="sv-category" className="block text-xs font-semibold text-[#202938]">
                    Concern Category <span className="text-[#94701E]">*</span>
                  </label>
                  <select
                    id="sv-category"
                    value={gCategory}
                    onChange={(e) => {
                      setGCategory(e.target.value);
                      setGFieldErrors((prev) => ({ ...prev, category: undefined }));
                    }}
                    className={`mt-1 w-full min-h-[44px] rounded-md border bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                      gFieldErrors.category ? 'border-red-400' : 'border-[#E5E7EB]'
                    }`}
                  >
                    <option value="">Select a category</option>
                    {CONCERN_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {gFieldErrors.category && (
                    <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                      {gFieldErrors.category}
                    </p>
                  )}
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#202938]">Privacy Mode</span>
                  <div className="mt-1 grid grid-cols-2 rounded-md border border-[#E5E7EB] bg-white">
                    <button
                      type="button"
                      onClick={() => setGAnonymous(true)}
                      className={`min-h-[42px] px-2 text-xs font-medium transition-colors ${
                        gAnonymous ? 'bg-[#102340] text-white' : 'text-[#697586] hover:text-[#102340]'
                      }`}
                    >
                      Anonymous
                    </button>
                    <button
                      type="button"
                      onClick={() => setGAnonymous(false)}
                      className={`min-h-[42px] px-2 text-xs font-medium transition-colors ${
                        !gAnonymous ? 'bg-[#102340] text-white' : 'text-[#697586] hover:text-[#102340]'
                      }`}
                    >
                      Confidential
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 border-l-2 border-[#C8A95B] bg-[#F7F8FA] px-4 py-3 text-xs leading-relaxed text-[#697586]">
                {gAnonymous ? (
                  <p>
                    <strong className="text-[#102340]">Anonymous:</strong> Your name and account are not attached. Save your tracking code after submitting to check progress.
                  </p>
                ) : (
                  <p>
                    <strong className="text-[#102340]">Confidential:</strong> Shared privately with the reviewing office and recorded under <strong>Profile → My Reports</strong>.
                  </p>
                )}

                {intendedOffice && (
                  <p className="flex items-center gap-2 pt-0.5 font-medium text-[#102340]">
                    <Building2 className="h-3.5 w-3.5 text-[#94701E]" />
                    <span>Assigned Office: {intendedOffice}</span>
                  </p>
                )}
              </div>

              {!gAnonymous && !currentUser && (
                <p className="text-xs text-[#94701E]">
                  Confidential submissions require{' '}
                  <Link to="/login" className="font-semibold underline">
                    Campus Login
                  </Link>
                  , or switch to Anonymous above.
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sv-subject" className="block text-xs font-semibold text-[#202938]">
                    Subject <span className="text-[#94701E]">*</span>
                  </label>
                  <input
                    id="sv-subject"
                    type="text"
                    value={gSubject}
                    onChange={(e) => {
                      setGSubject(e.target.value);
                      setGFieldErrors((prev) => ({ ...prev, subject: undefined }));
                    }}
                    placeholder="Brief title of the concern"
                    className={`mt-1 w-full min-h-[44px] rounded-md border px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                      gFieldErrors.subject ? 'border-red-400' : 'border-[#E5E7EB]'
                    }`}
                  />
                  {gFieldErrors.subject && (
                    <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                      {gFieldErrors.subject}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="sv-location" className="block text-xs font-semibold text-[#202938]">
                    Campus Location (Optional)
                  </label>
                  <input
                    id="sv-location"
                    type="text"
                    value={gLocation}
                    onChange={(e) => setGLocation(e.target.value)}
                    placeholder="e.g., Science Block, Floor 2"
                    className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sv-desc" className="block text-xs font-semibold text-[#202938]">
                  Description <span className="text-[#94701E]">*</span>
                </label>
                <textarea
                  id="sv-desc"
                  rows={4}
                  value={gDescription}
                  onChange={(e) => {
                    setGDescription(e.target.value);
                    setGFieldErrors((prev) => ({ ...prev, description: undefined }));
                  }}
                  placeholder="Describe what happened or what support is needed."
                  className={`mt-1 w-full rounded-md border p-3 text-sm focus:border-[#102340] focus:outline-none ${
                    gFieldErrors.description ? 'border-red-400' : 'border-[#E5E7EB]'
                  }`}
                />
                {gFieldErrors.description && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {gFieldErrors.description}
                  </p>
                )}
              </div>

              {gSubmitError && (
                <p role="alert" className="border-l-2 border-red-600 bg-red-50/70 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {gSubmitError}
                </p>
              )}

              <button
                type="submit"
                disabled={gSubmitting}
                className="min-h-[44px] w-full rounded-md bg-[#102340] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
              >
                {gSubmitting
                  ? 'Submitting...'
                  : gAnonymous
                  ? 'Submit Anonymously'
                  : 'Submit Confidentially'}
              </button>
            </form>
          )}
        </section>
      )}

      {/* VIEW 2: SAFE CAMPUS */}
      {activeView === 'safe-campus' && (
        <section aria-labelledby="safe-campus-heading" className="max-w-3xl space-y-6">
          <div className="space-y-1.5">
            <h2 id="safe-campus-heading" className="font-serif text-2xl font-semibold text-[#102340]">
              Safe Campus
            </h2>
            <p className="text-sm leading-relaxed text-[#697586]">
              Safe Campus reports go directly to the Designated Welfare Officer and are never visible to general staff or peers.
            </p>
          </div>

          {/* Single concise safety notice inside Safe Campus */}
          <div className="border-l-2 border-[#C8A95B] bg-[#FAF6EC]/70 px-4 py-3.5 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#94701E]" />
              <p className="text-xs leading-relaxed text-[#202938]">
                <strong className="text-[#102340]">Preview Notice:</strong> Only fictional sample reports are accepted here during this preview. Do not submit real incidents or use this portal for emergencies.
              </p>
            </div>
            <div>
              <a
                href={nationalPortalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B1930]"
              >
                <span>National Anti-Ragging Portal (antiragging.in)</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#C8A95B]" />
              </a>
            </div>
          </div>

          {confirmedSafety ? (
            <div role="status" className="space-y-4 border-y border-[#C8A95B] py-5">
              <div className="flex items-center gap-2 font-semibold text-[#102340]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#94701E]" />
                <span>Report Recorded</span>
              </div>
              <p className="text-sm text-[#697586]">
                Routed to the Designated Welfare Officer ({confirmedSafety.scenarioTitle}).
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-[#C8A95B] bg-[#F7F8FA] p-4">
                <code className="break-all font-mono text-base sm:text-lg font-semibold text-[#102340]">
                  {confirmedSafety.token}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(confirmedSafety.token, setCopiedSafetyToken)}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#102340] sm:w-auto"
                >
                  {copiedSafetyToken ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5 text-[#94701E]" />}
                  <span>{copiedSafetyToken ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setTrackInput(confirmedSafety.token);
                    openView('track');
                  }}
                  className="min-h-[44px] w-full rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white sm:w-auto"
                >
                  Track Report
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmedSafety(null)}
                  className="min-h-[44px] w-full rounded-md border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#102340] sm:w-auto"
                >
                  Test Another Scenario
                </button>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={handleSafetyScenarioSubmit} className="space-y-4 border-t border-[#E5E7EB] pt-5">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#102340]">
                  Sample Safe Campus Report
                </h3>
                <p className="mt-1 text-xs text-[#697586]">
                  Select a fictional scenario to test Welfare Officer intake and private status tracking.
                </p>
              </div>

              <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                {PREDEFINED_SAFETY_SCENARIOS.map((sc) => {
                  const selected = selectedScenarioId === sc.id;
                  return (
                    <label
                      key={sc.id}
                      className={`block cursor-pointer py-4 transition-colors ${
                        selected ? 'bg-[#F7F8FA] px-3' : 'hover:bg-[#F7F8FA]/50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="safety-scenario"
                          checked={selected}
                          onChange={() => setSelectedScenarioId(sc.id)}
                          className="mt-1 h-4 w-4 shrink-0 text-[#102340]"
                        />
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-semibold text-[#102340]">
                            {sc.title}{' '}
                            <span className="font-normal text-[#94701E]">· {sc.incidentType}</span>
                          </p>
                          <p className="text-xs leading-relaxed text-[#697586]">{sc.summary}</p>
                          <p className="text-[11px] text-[#697586]">Location: {sc.location}</p>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 text-xs text-[#202938]">
                <input
                  type="checkbox"
                  checked={sAnonymous}
                  onChange={(e) => setSAnonymous(e.target.checked)}
                  className="h-4 w-4 rounded border-[#E5E7EB] text-[#102340]"
                />
                <span>Submit anonymously</span>
              </label>

              {sError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {sError}
                </p>
              )}

              <button
                type="submit"
                disabled={sSubmitting}
                className="min-h-[44px] w-full rounded-md bg-[#102340] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
              >
                {sSubmitting ? 'Submitting...' : 'Submit Preview Report'}
              </button>
            </form>
          )}
        </section>
      )}

      {/* VIEW 3: TRACK MY REPORT */}
      {activeView === 'track' && (
        <section aria-labelledby="track-heading" className="max-w-3xl space-y-6">
          <div>
            <h2 id="track-heading" className="font-serif text-2xl font-semibold text-[#102340]">
              Track My Report
            </h2>
            <p className="mt-1 text-sm text-[#697586]">
              Enter the private tracking code issued on submission. Confidential concerns also appear under{' '}
              <Link to="/profile" className="font-semibold text-[#102340] underline">
                Profile → My Reports
              </Link>
              .
            </p>
          </div>

          <form noValidate onSubmit={handleTrackSubmit} className="space-y-3 border-b border-[#E5E7EB] pb-6">
            <label htmlFor="track-token-input" className="block text-xs font-semibold text-[#202938]">
              Tracking Code
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="track-token-input"
                type="text"
                value={trackInput}
                onChange={(e) => {
                  setTrackInput(e.target.value);
                  setTrackError(null);
                }}
                placeholder="Enter your tracking code"
                className="w-full flex-1 min-w-0 min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 font-mono text-sm uppercase focus:border-[#102340] focus:outline-none"
              />
              <button
                type="submit"
                disabled={trackLoading}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
              >
                <Search className="h-4 w-4 text-[#C8A95B]" />
                <span>{trackLoading ? 'Checking...' : 'Check Status'}</span>
              </button>
            </div>

            {trackError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {trackError}
              </p>
            )}
          </form>

          {trackedGrievance && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#94701E]">{trackedGrievance.category}</p>
                  <h3 className="mt-1 font-serif text-xl font-semibold text-[#102340]">
                    {trackedGrievance.subject}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#102340]">
                  {formatReportStatusLabel(trackedGrievance.status)}
                </span>
              </div>

              <dl className="grid gap-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[#697586]">Responsible Office</dt>
                  <dd className="mt-0.5 text-sm font-medium text-[#102340]">
                    {trackedGrievance.assignedOffice}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#697586]">Submitted On</dt>
                  <dd className="mt-0.5 text-sm font-medium tabular-nums text-[#102340]">
                    {new Date(trackedGrievance.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-[#E5E7EB] pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
                  Status Updates
                </h4>
                {trackedGrievance.updates.length === 0 ? (
                  <p className="mt-2 text-xs text-[#697586]">
                    Queued for review by {trackedGrievance.assignedOffice}.
                  </p>
                ) : (
                  <ol className="mt-3 divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                    {trackedGrievance.updates.map((u) => (
                      <li
                        key={u.id}
                        className="flex flex-col gap-0.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <span className="font-semibold text-[#102340]">
                            {formatReportStatusLabel(u.status)}:
                          </span>{' '}
                          <span className="text-[#202938]">{u.note}</span>
                        </div>
                        <span className="shrink-0 tabular-nums text-[#697586]">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}

          {trackedSafety && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#94701E]">
                    Safe Campus · {trackedSafety.incidentType}
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-semibold text-[#102340]">
                    Safe Campus Case
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#102340]">
                  {formatReportStatusLabel(trackedSafety.status)}
                </span>
              </div>
              <p className="text-xs text-[#697586]">
                Designated Student Welfare Officer · Submitted{' '}
                <span className="tabular-nums">
                  {new Date(trackedSafety.createdAt).toLocaleDateString()}
                </span>
              </p>
              <ol className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                {trackedSafety.updates.map((u) => (
                  <li key={u.id} className="py-3 text-xs text-[#202938]">
                    <strong className="text-[#102340]">
                      {formatReportStatusLabel(u.status)}:
                    </strong>{' '}
                    {u.note}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {/* VIEW 4: CARE & GUIDANCE */}
      {activeView === 'guidance' && (
        <section aria-labelledby="care-heading" className="space-y-7">
          <div>
            <h2 id="care-heading" className="font-serif text-2xl font-semibold text-[#102340]">
              Care &amp; Guidance
            </h2>
            <p className="mt-1 text-sm text-[#697586]">
              Practical steps and verified campus offices for academic, personal, and campus support.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            <article className="space-y-4 border-t border-[#E5E7EB] pt-4">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94701E]">
                  01 · Academic Support
                </p>
                <h3 className="font-serif text-xl font-semibold text-[#102340]">
                  Coursework &amp; Study Help
                </h3>
                <p className="text-sm leading-relaxed text-[#697586]">
                  Check verified notes in Academic Resources or request textbooks in the Book Bank. Speak with your department coordinator during office hours.
                </p>
              </div>
              <div className="space-y-2 border-t border-[#E5E7EB] pt-3 text-xs">
                {academicContacts.length > 0 ? (
                  academicContacts.map((c) => (
                    <div key={c.id} className="space-y-0.5">
                      <p className="font-semibold text-[#102340]">{c.title}</p>
                      <p className="text-[#697586]">
                        {c.phone || c.email} {c.availability ? `· ${c.availability}` : ''}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="italic text-[#697586]">
                    Department office hours are updated by the college office.
                  </p>
                )}
              </div>
            </article>

            <article className="space-y-4 border-t border-[#E5E7EB] pt-4">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94701E]">
                  02 · Student Well-Being
                </p>
                <h3 className="font-serif text-xl font-semibold text-[#102340]">
                  Personal Support &amp; Mentorship
                </h3>
                <p className="text-sm leading-relaxed text-[#697586]">
                  Inquiries are handled directly by college staff. Request an in-person meeting with a Student Welfare Officer or mentor during working hours.
                </p>
              </div>
              <div className="space-y-2 border-t border-[#E5E7EB] pt-3 text-xs">
                {wellbeingContacts.length > 0 ? (
                  wellbeingContacts.map((c) => (
                    <div key={c.id} className="space-y-0.5">
                      <p className="font-semibold text-[#102340]">{c.title}</p>
                      <p className="text-[#697586]">
                        {c.phone || c.email} {c.availability ? `· ${c.availability}` : ''}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="italic text-[#697586]">
                    Well-being office contacts are updated by college administration.
                  </p>
                )}
              </div>
            </article>

            <article className="space-y-4 border-t border-[#E5E7EB] pt-4">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94701E]">
                  03 · Campus Guidance
                </p>
                <h3 className="font-serif text-xl font-semibold text-[#102340]">
                  Dignity &amp; Accessibility
                </h3>
                <p className="text-sm leading-relaxed text-[#697586]">
                  Use Raise a Concern for facility or accessibility requests, and check the Important Contacts directory for statutory helplines.
                </p>
              </div>
              <div className="space-y-2 border-t border-[#E5E7EB] pt-3 text-xs">
                {campusGuidanceContacts.length > 0 ? (
                  campusGuidanceContacts.map((c) => (
                    <div key={c.id} className="space-y-0.5">
                      <p className="font-semibold text-[#102340]">{c.title}</p>
                      <p className="text-[#697586]">
                        {c.phone || c.email} {c.availability ? `· ${c.availability}` : ''}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="italic text-[#697586]">
                    Statutory committee contacts are updated by college administration.
                  </p>
                )}
              </div>
            </article>
          </div>

          <GoldOrnamentalRule />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#202938]">
              Looking for phone numbers, email addresses, or office hours?
            </p>
            <button
              type="button"
              onClick={() => openView('contacts')}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B1930] sm:w-auto"
            >
              <span>Open Important Contacts</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#C8A95B]" />
            </button>
          </div>
        </section>
      )}

      {/* VIEW 5: IMPORTANT CONTACTS */}
      {activeView === 'contacts' && (
        <section aria-labelledby="contacts-heading" className="space-y-5">
          <div>
            <h2 id="contacts-heading" className="font-serif text-2xl font-semibold text-[#102340]">
              Important Contacts
            </h2>
            <p className="mt-1 text-sm text-[#697586]">
              Campus offices, welfare officers, and verified support helplines maintained by college administration.
            </p>
          </div>

          {contacts.length === 0 ? (
            <div className="border-y border-[#E5E7EB] py-10 text-center">
              <p className="font-serif text-lg font-medium text-[#102340]">
                Support directory is being updated by the college office.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-[#94701E]">
                      {CONTACT_GROUP_LABELS[contact.groupKey] || contact.groupKey}
                    </p>
                    <h3 className="font-serif text-lg font-medium text-[#102340] break-words">
                      {contact.title}
                    </h3>
                    <p className="text-xs text-[#697586]">
                      {contact.roleLabel}
                      {contact.availability ? ` · ${contact.availability}` : ''}
                    </p>
                  </div>

                  {contact.isConfigured && (contact.phone || contact.email) ? (
                    <div className="flex flex-col items-stretch gap-2 sm:shrink-0 sm:flex-row sm:items-center">
                      {contact.phone && (
                        <a
                          href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
                          <span className="tabular-nums">{contact.phone}</span>
                        </a>
                      )}
                      {contact.email && (
                        <a
                          href={`mailto:${contact.email}`}
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B1930] break-all sm:w-auto"
                        >
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#C8A95B]" />
                          <span>{contact.email}</span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <span className="shrink-0 text-xs italic text-[#697586]">
                      Not yet configured
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
