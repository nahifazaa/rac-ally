import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  MapPin,
  MessageSquarePlus,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ReportStatus, SafetyReport } from '../types/domain';
import {
  formatCaseReference,
  formatReportStatusLabel,
  getForwardWelfareStatuses,
} from '../utils/workflows';

interface WelfareCaseDetailViewProps {
  report: SafetyReport;
  backTo: string;
  backLabel: string;
  internalNotesSchemaReady: boolean;
  onUpdateStatus: (
    reportId: string,
    status: ReportStatus,
    studentNote: string,
    internalNote?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onAddInternalNote: (
    reportId: string,
    note: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

const LIFECYCLE_STEPS: ReportStatus[] = ['submitted', 'acknowledged', 'under_review', 'resolved'];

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

export const WelfareCaseDetailView: React.FC<WelfareCaseDetailViewProps> = ({
  report,
  backTo,
  backLabel,
  onUpdateStatus,
  onAddInternalNote,
}) => {
  const [studentNote, setStudentNote] = useState('');
  const [combinedInternalNote, setCombinedInternalNote] = useState('');
  const [standaloneInternalNote, setStandaloneInternalNote] = useState('');
  const [savingStatus, setSavingStatus] = useState<ReportStatus | null>(null);
  const [savingInternal, setSavingInternal] = useState(false);
  const [confirmResolveOpen, setConfirmResolveOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setFeedback(null);
    setStudentNote('');
    setCombinedInternalNote('');
    setStandaloneInternalNote('');
    setConfirmResolveOpen(false);
  }, [report.id]);

  useEffect(() => {
    if (!confirmResolveOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingStatus) {
        setConfirmResolveOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmResolveOpen, savingStatus]);

  const forwardStatuses = getForwardWelfareStatuses(report.status);
  const currentStepIndex = LIFECYCLE_STEPS.indexOf(report.status);
  const internalNotes = report.internalNotes || [];

  const handleStatusCommit = async (nextStatus: ReportStatus) => {
    if (savingStatus) return;
    setFeedback(null);
    setSavingStatus(nextStatus);
    const res = await onUpdateStatus(
      report.id,
      nextStatus,
      studentNote,
      combinedInternalNote
    );
    setSavingStatus(null);
    setConfirmResolveOpen(false);

    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Unable to update case status.' });
      return;
    }

    setStudentNote('');
    setCombinedInternalNote('');
    setFeedback({
      type: 'ok',
      text:
        nextStatus === 'resolved'
          ? 'Case marked Resolved and moved to Resolved Cases.'
          : `Case status updated to ${formatReportStatusLabel(nextStatus)}.`,
    });
  };

  const handleInternalNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingInternal) return;
    setFeedback(null);
    if (!standaloneInternalNote.trim()) {
      setFeedback({ type: 'err', text: 'Please enter an internal note before saving.' });
      return;
    }
    setSavingInternal(true);
    const res = await onAddInternalNote(report.id, standaloneInternalNote);
    setSavingInternal(false);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Unable to save internal note.' });
      return;
    }
    setStandaloneInternalNote('');
    setFeedback({
      type: 'ok',
      text: 'Internal note saved. This note remains hidden from student tracking.',
    });
  };

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <Link
          to={backTo}
          className="inline-flex min-h-[42px] max-w-full items-center gap-2 text-xs font-semibold text-[#102340] hover:text-[#94701E]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0 text-[#94701E]" />
          <span className="break-words">{backLabel}</span>
        </Link>

        <span className={`text-xs font-semibold shrink-0 ${statusTextClasses(report.status)}`}>
          {formatReportStatusLabel(report.status)}
        </span>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`border-l-2 px-4 py-3 text-xs font-medium break-words [overflow-wrap:anywhere] ${
            feedback.type === 'err'
              ? 'border-red-600 bg-red-50/70 text-red-800'
              : 'border-emerald-600 bg-emerald-50/70 text-emerald-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Case Summary & Metadata Header */}
      <section className="space-y-5 min-w-0">
        <div className="flex flex-col gap-2 border-b border-[#E5E7EB] pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[#102340]">
                {formatCaseReference(report.id)}
              </span>
              <span className="font-semibold text-[#94701E]">· {report.incidentType}</span>
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#102340] sm:text-2xl break-words">
              {report.incidentType} Case Record
            </h2>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#697586]">
            <Lock className="h-3.5 w-3.5 text-[#94701E]" />
            <span>{report.isAnonymous ? 'Anonymous' : 'Confidential'}</span>
          </span>
        </div>

        {/* Clean Metadata Strip */}
        <dl className="grid gap-4 border-b border-[#E5E7EB] pb-5 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-[#697586]">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
              <span>Reference ID</span>
            </dt>
            <dd className="mt-1 font-mono font-semibold text-[#102340] break-all">
              {formatCaseReference(report.id)}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-[#697586]">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
              <span>Date</span>
            </dt>
            <dd className="mt-1 font-medium text-[#102340] break-words">
              {report.incidentDate || new Date(report.createdAt).toLocaleDateString()}
            </dd>
            <dd className="mt-0.5 text-[11px] tabular-nums text-[#697586]">
              Logged: {new Date(report.createdAt).toLocaleString()}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-[#697586]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
              <span>Location</span>
            </dt>
            <dd className="mt-1 font-medium text-[#102340] break-words">
              {report.location || 'Not specified'}
            </dd>
          </div>

          <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-[#697586]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
              <span>Submission Mode</span>
            </dt>
            <dd className="mt-1 font-medium text-[#102340]">
              {report.isAnonymous ? 'Anonymous' : 'Confidential'}
            </dd>
          </div>
        </dl>

        {/* Description */}
        <div className="space-y-1.5 border-b border-[#E5E7EB] pb-5 min-w-0">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
            Description
          </h3>
          <p className="text-sm leading-relaxed text-[#202938] break-words [overflow-wrap:anywhere] whitespace-pre-wrap">
            {report.summary}
          </p>
        </div>

        {/* Status Lifecycle Stepper */}
        <div className="space-y-2 border-b border-[#E5E7EB] pb-5 min-w-0">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#697586]">
            Case Lifecycle
          </h3>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 min-w-0">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const reached = idx <= currentStepIndex;
              const isCurrent = idx === currentStepIndex;
              return (
                <li
                  key={step}
                  className={`flex min-w-0 items-center gap-1.5 rounded-md border px-2.5 py-2 text-[11px] sm:text-xs font-medium ${
                    isCurrent
                      ? 'border-[#102340] bg-[#102340] text-white'
                      : reached
                      ? 'border-[#C8A95B]/70 bg-[#FAF6EC] text-[#102340]'
                      : 'border-[#E5E7EB] bg-white text-[#697586]'
                  }`}
                >
                  <span className="tabular-nums font-semibold shrink-0">{idx + 1}.</span>
                  <span className="min-w-0 break-words leading-tight">
                    {formatReportStatusLabel(step)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Status Update Action Panel or Resolved Notice */}
      {report.status === 'resolved' ? (
        <section className="flex items-start gap-3 border-l-2 border-emerald-600 bg-emerald-50/50 px-4 py-3.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div className="min-w-0 space-y-1">
            <h3 className="text-sm font-semibold text-emerald-950">
              Case Resolved
            </h3>
            <p className="text-xs leading-relaxed text-emerald-900">
              This case is archived under Resolved Cases with its full Case History preserved. Internal notes can still be recorded below.
            </p>
          </div>
        </section>
      ) : (
        <section
          aria-labelledby="status-progression-heading"
          className="space-y-4 border-b border-[#E5E7EB] pb-6 min-w-0"
        >
          <div>
            <h3
              id="status-progression-heading"
              className="font-serif text-lg font-semibold text-[#102340]"
            >
              Update Case Status
            </h3>
            <p className="mt-0.5 text-xs text-[#697586]">
              Submitted → Acknowledged → Under Review → Resolved
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 min-w-0">
            <div className="min-w-0">
              <label htmlFor="case-student-note" className="block text-xs font-semibold text-[#102340]">
                Student-Visible Update
              </label>
              <p className="mt-0.5 text-[11px] text-[#697586]">
                Shown when checking the private tracking code.
              </p>
              <textarea
                id="case-student-note"
                rows={3}
                value={studentNote}
                onChange={(e) => setStudentNote(e.target.value)}
                placeholder="Optional progress update for tracking..."
                className="mt-1.5 w-full max-w-full min-w-0 rounded-md border border-[#E5E7EB] bg-white p-3 text-sm focus:border-[#102340] focus:outline-none"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="case-combined-internal-note"
                className="block text-xs font-semibold text-[#102340]"
              >
                Internal Note (Optional)
              </label>
              <p className="mt-0.5 text-[11px] text-[#697586]">
                Restricted to Welfare Officers; hidden from student tracking.
              </p>
              <textarea
                id="case-combined-internal-note"
                rows={3}
                value={combinedInternalNote}
                onChange={(e) => setCombinedInternalNote(e.target.value)}
                placeholder="Optional internal observation..."
                className="mt-1.5 w-full max-w-full min-w-0 rounded-md border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#102340] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
            {forwardStatuses.map((nextSt) => {
              const isResolve = nextSt === 'resolved';
              return (
                <button
                  key={nextSt}
                  type="button"
                  disabled={savingStatus !== null}
                  onClick={() => {
                    if (isResolve) {
                      setConfirmResolveOpen(true);
                    } else {
                      void handleStatusCommit(nextSt);
                    }
                  }}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 sm:w-auto ${
                    isResolve
                      ? 'bg-[#102340] text-white hover:bg-[#0B1930]'
                      : 'border border-[#E5E7EB] bg-white text-[#102340] hover:border-[#C8A95B]'
                  }`}
                >
                  <span>
                    {savingStatus === nextSt
                      ? 'Saving...'
                      : `Mark ${formatReportStatusLabel(nextSt)}`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Case History + Internal Notes */}
      <div className="grid gap-8 lg:grid-cols-2 min-w-0">
        {/* Case History */}
        <section aria-labelledby="case-history-heading" className="space-y-4 min-w-0">
          <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] pb-3">
            <div className="min-w-0">
              <h3 id="case-history-heading" className="font-serif text-lg font-semibold text-[#102340]">
                Case History
              </h3>
              <p className="mt-0.5 text-xs text-[#697586]">
                Chronological status updates visible in report tracking.
              </p>
            </div>
            <Clock className="mt-1 h-4 w-4 shrink-0 text-[#94701E]" />
          </div>

          {report.updates.length === 0 ? (
            <p className="text-xs text-[#697586]">No status updates recorded yet.</p>
          ) : (
            <ol className="divide-y divide-[#E5E7EB] border-b border-[#E5E7EB]">
              {report.updates.map((upd) => (
                <li key={upd.id} className="space-y-1 py-3 text-xs min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`font-semibold ${statusTextClasses(upd.status)}`}>
                      {formatReportStatusLabel(upd.status)}
                    </span>
                    <span className="tabular-nums text-[11px] text-[#697586]">
                      {new Date(upd.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#202938] break-words [overflow-wrap:anywhere]">
                    {upd.note}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Internal Notes */}
        <section aria-labelledby="internal-notes-heading" className="space-y-4 min-w-0">
          <div className="border-b border-[#E5E7EB] pb-3">
            <div className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
              <h3
                id="internal-notes-heading"
                className="font-serif text-lg font-semibold text-[#102340] break-words"
              >
                Internal Notes
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#697586] break-words">
              Private to Welfare Officers. Never visible in student tracking.
            </p>
          </div>

          {internalNotes.length === 0 ? (
            <p className="text-xs text-[#697586]">No internal notes recorded yet.</p>
          ) : (
            <ol className="space-y-3">
              {internalNotes.map((item) => (
                <li
                  key={item.id}
                  className="space-y-1 border-l-2 border-[#C8A95B] bg-[#FAF6EC]/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94701E]">
                    <span className="font-semibold">{item.authorName || 'Welfare Officer'}</span>
                    <span className="tabular-nums text-[#697586]">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#202938] break-words whitespace-pre-wrap">
                    {item.note}
                  </p>
                </li>
              ))}
            </ol>
          )}

          <form noValidate onSubmit={handleInternalNoteSubmit} className="space-y-3 pt-1">
            <label htmlFor="standalone-internal-note" className="block text-xs font-semibold text-[#102340]">
              Add Internal Note
            </label>
            <textarea
              id="standalone-internal-note"
              rows={3}
              value={standaloneInternalNote}
              onChange={(e) => setStandaloneInternalNote(e.target.value)}
              placeholder="Record a private Welfare Officer note..."
              className="w-full rounded-md border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm focus:border-[#102340] focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingInternal}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-[#102340] bg-white px-4 py-2 text-xs font-semibold text-[#102340] hover:bg-[#F7F8FA] disabled:opacity-50 sm:w-auto"
            >
              <MessageSquarePlus className="h-4 w-4 text-[#94701E]" />
              <span>{savingInternal ? 'Saving Note...' : 'Save Internal Note'}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Explicit Confirmation Dialog Before Marking Resolved */}
      {confirmResolveOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102340]/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolve-dialog-title"
          aria-describedby="resolve-dialog-desc"
        >
          <div className="w-full max-w-md space-y-4 rounded-md border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#94701E]" />
                <h2 id="resolve-dialog-title" className="font-serif text-lg font-semibold text-[#102340]">
                  Confirm Case Resolution
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                disabled={savingStatus !== null}
                onClick={() => setConfirmResolveOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#697586] hover:bg-[#F7F8FA] hover:text-[#102340]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p id="resolve-dialog-desc" className="text-xs leading-relaxed text-[#697586]">
              Mark{' '}
              <strong className="font-mono text-[#102340]">
                {formatCaseReference(report.id)}
              </strong>{' '}
              ({report.incidentType}) as <strong>Resolved</strong>?
            </p>

            <ul className="space-y-1 border-l-2 border-[#C8A95B] bg-[#F7F8FA] px-3 py-2.5 text-xs text-[#202938]">
              <li>Moves immediately to Resolved Cases.</li>
              <li>Case details and Case History remain preserved.</li>
              <li>Resolved status cannot be reopened once finalized.</li>
            </ul>

            {studentNote.trim() && (
              <div className="border-t border-[#E5E7EB] pt-2 text-xs">
                <p className="font-semibold text-[#102340]">Student-Visible Note:</p>
                <p className="mt-1 text-[#697586] break-words">{studentNote.trim()}</p>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={savingStatus !== null}
                onClick={() => setConfirmResolveOpen(false)}
                className="min-h-[42px] w-full rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#102340] hover:bg-[#F7F8FA] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingStatus !== null}
                onClick={() => void handleStatusCommit('resolved')}
                className="min-h-[42px] w-full rounded-md bg-[#102340] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
              >
                {savingStatus === 'resolved' ? 'Resolving...' : 'Confirm & Mark Resolved'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
