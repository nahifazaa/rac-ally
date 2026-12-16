import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Filter,
  Plus,
  Search,
  Shield,
  Upload,
  User,
  X,
} from 'lucide-react';
import { FileUploadField } from '../components/FileUploadField';
import { useApp } from '../context/AppContext';
import type { AcademicResource, ResourceType } from '../types/domain';
import { formatBytes, resolveContributorLabel, validateUploadFile } from '../utils/security';
import { filterVaultResources } from '../utils/workflows';

const ACADEMIC_YEARS = ['First Year', 'Second Year', 'Third Year', 'Postgraduate'];
const SEMESTERS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
];
const RESOURCE_TYPES: ResourceType[] = [
  'Question Paper',
  'Lecture Notes',
  'Reference Material',
  'Practical Manual',
  'Presentation',
  'Model Question Paper',
  'Revision Material',
  'Authorized Document',
];

function formatResourceStatus(status: AcademicResource['status']): string {
  switch (status) {
    case 'approved':
      return 'Approved';
    case 'pending_approval':
      return 'Pending';
    case 'rejected':
      return 'Rejected';
    case 'removed':
      return 'Removed';
  }
}

export const ContributorBadge: React.FC<{ label: AcademicResource['contributorLabel'] }> = ({
  label,
}) => {
  if (label === 'Verified Faculty') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#94701E]">
        <Award className="h-3.5 w-3.5 text-[#C8A95B]" />
        <span>Verified Faculty</span>
      </span>
    );
  }
  if (label === 'Official Resource') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#102340]">
        <Shield className="h-3.5 w-3.5 text-[#102340]" />
        <span>Official Resource</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#697586]">
      <User className="h-3.5 w-3.5" />
      <span>Student Contribution</span>
    </span>
  );
};

export const VaultPage: React.FC = () => {
  const {
    currentUser,
    departments,
    resources,
    uploadAcademicResource,
    getResourceFileUrl,
  } = useApp();

  const [viewMode, setViewMode] = useState<'browse' | 'history'>('browse');
  const [showUpload, setShowUpload] = useState(false);

  const [departmentId, setDepartmentId] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [semester, setSemester] = useState('');
  const [subject, setSubject] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [upDeptId, setUpDeptId] = useState(departments[0]?.id || '');
  const [upYear, setUpYear] = useState(ACADEMIC_YEARS[0]);
  const [upSemester, setUpSemester] = useState(SEMESTERS[0]);
  const [upSubject, setUpSubject] = useState(departments[0]?.subjects[0] || '');
  const [upType, setUpType] = useState<ResourceType>('Lecture Notes');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadTitleError, setUploadTitleError] = useState<string | null>(null);
  const [uploadFileError, setUploadFileError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);

  const [previewResource, setPreviewResource] = useState<AcademicResource | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const selectedDeptObj = departments.find((d) => d.id === departmentId);
  const availableSubjects = useMemo(() => {
    if (selectedDeptObj) return selectedDeptObj.subjects;
    return Array.from(new Set(departments.flatMap((d) => d.subjects)));
  }, [departments, selectedDeptObj]);

  const uploadDeptObj = departments.find((d) => d.id === (upDeptId || departments[0]?.id));
  const uploadSubjects = uploadDeptObj?.subjects || [];
  const isAdmin = Boolean(currentUser?.roles.includes('admin'));

  const filteredResources = useMemo(
    () =>
      filterVaultResources(
        resources,
        { departmentId, academicYear, semester, subject, resourceType, searchQuery },
        currentUser?.id,
        isAdmin
      ),
    [resources, departmentId, academicYear, semester, subject, resourceType, searchQuery, currentUser?.id, isAdmin]
  );

  const recentlyAdded = useMemo(
    () => resources.filter((r) => r.status === 'approved').slice(0, 3),
    [resources]
  );

  const myContributions = useMemo(
    () => (currentUser ? resources.filter((r) => r.uploadedBy === currentUser.id) : []),
    [resources, currentUser]
  );

  const trustedIdentity = currentUser
    ? resolveContributorLabel(currentUser.roles, currentUser.isVerifiedFaculty)
    : null;

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    setUploadError(null);
    setUploadTitleError(null);
    setUploadFileError(null);
    setUploadSuccess(null);

    let hasErr = false;
    if (title.trim().length < 3) {
      setUploadTitleError('Please enter a resource title (at least 3 characters).');
      hasErr = true;
    }

    if (!selectedFile) {
      setUploadFileError('Please attach an authorized PDF document (.pdf).');
      hasErr = true;
    } else {
      const check = validateUploadFile(selectedFile, 'vault_pdf');
      if (!check.valid) {
        setUploadFileError(check.error || 'Invalid PDF file.');
        hasErr = true;
      }
    }

    if (hasErr || !selectedFile) return;

    setUploading(true);
    setUploadProgress(15);
    const res = await uploadAcademicResource({
      title,
      description,
      departmentId: upDeptId || departments[0]?.id || '',
      academicYear: upYear,
      semester: upSemester,
      subject: upSubject || uploadSubjects[0] || 'General',
      resourceType: upType,
      file: selectedFile,
      onProgress: (pct) => setUploadProgress(pct),
    });
    setUploading(false);
    setUploadProgress(null);

    if (!res.ok) {
      setUploadError(res.error || 'Upload failed.');
      return;
    }

    setTitle('');
    setDescription('');
    setSelectedFile(null);
    setUploadSuccess(
      res.data?.status === 'approved'
        ? 'Published to Academic Resources under your verified profile.'
        : 'Submitted for review. Student uploads appear once approved by college administration.'
    );
    setShowUpload(false);
  };

  const handlePreview = async (item: AcademicResource) => {
    setFileError(null);
    const res = await getResourceFileUrl(item);
    if (!res.ok || !res.data) {
      setFileError(res.error || 'Unable to open PDF preview.');
      return;
    }
    setPreviewResource(item);
    setPreviewUrl(res.data);
  };

  const handleDownload = async (item: AcademicResource) => {
    setFileError(null);
    const res = await getResourceFileUrl(item);
    if (!res.ok || !res.data) {
      setFileError(res.error || 'Unable to download document.');
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = res.data;
    anchor.download = item.fileName || `${item.title.replace(/\s+/g, '-').toLowerCase()}.pdf`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const clearFilters = () => {
    setDepartmentId('');
    setAcademicYear('');
    setSemester('');
    setSubject('');
    setResourceType('');
    setSearchQuery('');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10 space-y-7">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#94701E]">
            Digital Academic Library
          </p>
          <h1 className="font-serif text-[clamp(1.6rem,4vw,2.15rem)] font-semibold text-[#102340]">
            Academic Resources
          </h1>
          <p className="max-w-xl text-sm text-[#697586]">
            Question papers, lecture notes, practical manuals, and revision guides organized by department and semester.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center border-b border-[#E5E7EB] sm:border-b-0 sm:gap-1">
            <button
              type="button"
              onClick={() => setViewMode('browse')}
              className={`min-h-[42px] px-3 py-1.5 text-xs font-medium transition-colors border-b-2 ${
                viewMode === 'browse'
                  ? 'border-[#102340] text-[#102340]'
                  : 'border-transparent text-[#697586] hover:text-[#102340]'
              }`}
            >
              Browse Library
            </button>
            <button
              type="button"
              onClick={() => setViewMode('history')}
              className={`min-h-[42px] px-3 py-1.5 text-xs font-medium transition-colors border-b-2 ${
                viewMode === 'history'
                  ? 'border-[#102340] text-[#102340]'
                  : 'border-transparent text-[#697586] hover:text-[#102340]'
              }`}
            >
              My Uploads ({myContributions.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              setUploadSuccess(null);
              setShowUpload((v) => !v);
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B1930] sm:w-auto"
          >
            <Plus className="h-4 w-4 shrink-0 text-[#C8A95B]" />
            <span>Upload Material</span>
          </button>
        </div>
      </header>

      {uploadSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 border-l-2 border-[#C8A95B] bg-[#F7F8FA] px-4 py-3 text-sm text-[#102340]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#94701E]" />
          <span>{uploadSuccess}</span>
        </div>
      )}

      {fileError && (
        <div role="alert" className="border-l-2 border-red-600 bg-red-50/70 px-4 py-3 text-xs text-red-800">
          {fileError}
        </div>
      )}

      {/* Upload Panel */}
      {showUpload && (
        <section
          aria-label="Upload Academic Resource"
          className="border-y border-[#C8A95B]/60 bg-[#F7F8FA] px-4 py-6 sm:px-6"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
            <div className="min-w-0">
              <h2 className="font-serif text-xl font-semibold text-[#102340]">
                Contribute Study Material
              </h2>
              <p className="mt-1 text-xs text-[#697586]">
                Upload authorized PDF documents only (max 15 MB).
              </p>
            </div>
            <button
              type="button"
              aria-label="Close upload form"
              onClick={() => setShowUpload(false)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#697586] hover:bg-white hover:text-[#102340]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {!currentUser ? (
            <div className="py-5 text-sm text-[#697586]">
              Please{' '}
              <Link to="/login" className="font-semibold text-[#102340] underline">
                sign in with your campus account
              </Link>{' '}
              to contribute materials.
            </div>
          ) : (
            <form noValidate onSubmit={handleUpload} className="mt-5 space-y-4">
              {trustedIdentity && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[#697586]">Attribution:</span>
                    <ContributorBadge label={trustedIdentity.label} />
                  </div>
                  <span className="font-medium text-[#102340]">
                    {trustedIdentity.initialStatus === 'approved'
                      ? 'Publishes directly'
                      : 'Reviewed before publishing'}
                  </span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0 sm:col-span-2">
                  <label htmlFor="vault-title" className="block text-xs font-semibold text-[#202938]">
                    Resource Title <span className="text-[#94701E]">*</span>
                  </label>
                  <input
                    id="vault-title"
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setUploadTitleError(null);
                    }}
                    placeholder="e.g., Operating Systems — 2024 End Semester Question Paper"
                    className={`mt-1 w-full min-h-[44px] rounded-md border bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                      uploadTitleError ? 'border-red-400' : 'border-[#E5E7EB]'
                    }`}
                  />
                  {uploadTitleError && (
                    <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                      {uploadTitleError}
                    </p>
                  )}
                </div>

                <div className="min-w-0">
                  <label htmlFor="vault-up-dept" className="block text-xs font-semibold text-[#202938]">
                    Department
                  </label>
                  <select
                    id="vault-up-dept"
                    value={upDeptId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setUpDeptId(nextId);
                      const dept = departments.find((d) => d.id === nextId);
                      if (dept?.subjects[0]) setUpSubject(dept.subjects[0]);
                    }}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="vault-up-year" className="block text-xs font-semibold text-[#202938]">
                    Academic Year
                  </label>
                  <select
                    id="vault-up-year"
                    value={upYear}
                    onChange={(e) => setUpYear(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  >
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="vault-up-sem" className="block text-xs font-semibold text-[#202938]">
                    Semester
                  </label>
                  <select
                    id="vault-up-sem"
                    value={upSemester}
                    onChange={(e) => setUpSemester(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="vault-up-subject" className="block text-xs font-semibold text-[#202938]">
                    Subject
                  </label>
                  <select
                    id="vault-up-subject"
                    value={upSubject}
                    onChange={(e) => setUpSubject(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  >
                    {uploadSubjects.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="vault-up-type" className="block text-xs font-semibold text-[#202938]">
                    Resource Type
                  </label>
                  <select
                    id="vault-up-type"
                    value={upType}
                    onChange={(e) => setUpType(e.target.value as ResourceType)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  >
                    {RESOURCE_TYPES.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <FileUploadField
                    id="vault-file"
                    label="Authorized PDF Document"
                    helperText="PDF files only (.pdf), up to 15 MB."
                    kind="vault_pdf"
                    required
                    file={selectedFile}
                    onFileChange={(f) => {
                      setSelectedFile(f);
                      setUploadFileError(null);
                    }}
                    externalError={uploadFileError}
                    uploading={uploading}
                    progress={uploadProgress}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="vault-desc" className="block text-xs font-semibold text-[#202938]">
                    Notes / Syllabus Coverage
                  </label>
                  <textarea
                    id="vault-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Briefly describe topics, year coverage, or authorization source."
                    className="mt-1 w-full rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                  />
                </div>
              </div>

              {uploadError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {uploadError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="min-h-[44px] w-full rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#697586] hover:text-[#102340] sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
                >
                  <Upload className="h-4 w-4 text-[#C8A95B]" />
                  <span>{uploading ? 'Uploading...' : 'Submit Resource'}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {viewMode === 'history' ? (
        <section className="space-y-4" aria-label="My contribution history">
          <h2 className="font-serif text-xl font-semibold text-[#102340]">
            My Academic Uploads
          </h2>
          {!currentUser ? (
            <div className="border-y border-[#E5E7EB] py-6 text-sm text-[#697586]">
              Sign in to view your uploaded resources and review status.{' '}
              <Link to="/login" className="font-semibold text-[#102340] underline">
                Campus Login
              </Link>
            </div>
          ) : myContributions.length === 0 ? (
            <div className="border-y border-[#E5E7EB] py-8 text-center text-sm text-[#697586]">
              You have not uploaded any academic resources yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {myContributions.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#697586]">
                      <span>{item.departmentName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.semester}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.subject}</span>
                      <span aria-hidden="true">·</span>
                      <ContributorBadge label={item.contributorLabel} />
                    </div>
                    <h3 className="font-serif text-lg font-medium text-[#102340] break-words">
                      {item.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 sm:justify-end">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        item.status === 'approved'
                          ? 'text-emerald-700'
                          : item.status === 'pending_approval'
                          ? 'text-[#94701E]'
                          : 'text-red-700'
                      }`}
                    >
                      {item.status === 'approved' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      {formatResourceStatus(item.status)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePreview(item)}
                      className="min-h-[42px] w-full rounded-md border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
                    >
                      Preview
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-8">
          {/* Recently Added flat editorial strip */}
          {recentlyAdded.length > 0 && !searchQuery && !departmentId && (
            <section aria-label="Recently added materials" className="border-b border-[#E5E7EB] pb-6">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#102340]">
                  Recently Added
                </h2>
                <span className="text-xs text-[#697586]">Verified archive</span>
              </div>
              <div className="grid gap-5 md:grid-cols-3">
                {recentlyAdded.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between border-t border-[#E5E7EB] pt-3"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs text-[#697586]">
                        {item.departmentName} · {item.resourceType}
                      </p>
                      <h3 className="font-serif text-base font-semibold leading-snug text-[#102340]">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#697586]">
                        {item.subject} · {item.semester}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between pt-2">
                      <ContributorBadge label={item.contributorLabel} />
                      <button
                        type="button"
                        onClick={() => handlePreview(item)}
                        className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#102340] hover:text-[#94701E]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Search & Filters */}
          <section aria-label="Filter academic resources" className="border-b border-[#E5E7EB] pb-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#102340]">
                <Filter className="h-3.5 w-3.5 text-[#94701E]" />
                <span>Filter Library</span>
              </div>
              {(departmentId || academicYear || semester || subject || resourceType || searchQuery) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-medium text-[#94701E] hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
              <div className="min-w-0 sm:col-span-2 lg:col-span-2">
                <label htmlFor="vault-search" className="sr-only">
                  Search materials
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#697586]" />
                  <input
                    id="vault-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, subject, or contributor..."
                    className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white py-2 pr-3 pl-9 text-sm focus:border-[#102340] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="filter-dept" className="sr-only">
                  Department
                </label>
                <select
                  id="filter-dept"
                  value={departmentId}
                  onChange={(e) => {
                    setDepartmentId(e.target.value);
                    setSubject('');
                  }}
                  className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-year" className="sr-only">
                  Academic Year
                </label>
                <select
                  id="filter-year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                >
                  <option value="">All Years</option>
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-sem" className="sr-only">
                  Semester
                </label>
                <select
                  id="filter-sem"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                >
                  <option value="">All Semesters</option>
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-subject" className="sr-only">
                  Subject
                </label>
                <select
                  id="filter-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                >
                  <option value="">All Subjects</option>
                  {availableSubjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-type" className="sr-only">
                  Resource Type
                </label>
                <select
                  id="filter-type"
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value)}
                  className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                >
                  <option value="">All Types</option>
                  {RESOURCE_TYPES.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Resource Catalog */}
          <section aria-label="Academic resources catalog">
            <div className="mb-2 flex items-center justify-between text-xs text-[#697586]">
              <span className="tabular-nums">
                {filteredResources.length} resource{filteredResources.length === 1 ? '' : 's'}
              </span>
              <span>Authorized academic documents</span>
            </div>

            {filteredResources.length === 0 ? (
              <div className="border-y border-[#E5E7EB] py-10 text-center">
                <FileText className="mx-auto h-7 w-7 text-[#697586]" />
                <h3 className="mt-3 font-serif text-lg font-medium text-[#102340]">
                  No resources match the current filters
                </h3>
                <p className="mt-1 text-sm text-[#697586]">
                  Try broadening your department, semester, or keyword filters.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
                {filteredResources.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:py-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#697586]">
                        <span className="font-medium text-[#102340]">{item.departmentName}</span>
                        <span aria-hidden="true">/</span>
                        <span>{item.academicYear}</span>
                        <span aria-hidden="true">/</span>
                        <span>{item.semester}</span>
                        <span aria-hidden="true">/</span>
                        <span>{item.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.resourceType}</span>
                      </div>

                      <h3 className="font-serif text-lg font-semibold text-[#102340] break-words">
                        {item.title}
                      </h3>

                      {item.description && (
                        <p className="max-w-2xl text-sm text-[#697586]">{item.description}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs">
                        <ContributorBadge label={item.contributorLabel} />
                        <span aria-hidden="true" className="text-[#697586]">·</span>
                        <span className="text-[#697586]">Shared by {item.contributorName}</span>
                        <span aria-hidden="true" className="text-[#697586]">·</span>
                        <span className="tabular-nums text-[#697586]">{formatBytes(item.fileSizeBytes)}</span>
                        {item.status === 'pending_approval' && (
                          <>
                            <span aria-hidden="true" className="text-[#697586]">·</span>
                            <span className="font-semibold text-[#94701E]">Pending</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:flex sm:shrink-0 sm:items-center">
                      <button
                        type="button"
                        onClick={() => handlePreview(item)}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#102340] transition-colors hover:border-[#C8A95B] sm:w-auto"
                      >
                        <Eye className="h-4 w-4 text-[#94701E]" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0B1930] sm:w-auto"
                      >
                        <Download className="h-4 w-4 text-[#C8A95B]" />
                        <span>Download</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PDF Preview Modal */}
      {previewResource && previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102340]/55 p-3 sm:p-4"
        >
          <div className="flex h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-md border border-[#E5E7EB] bg-white sm:h-[85vh]">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5E7EB] px-4 py-3 sm:px-5 sm:py-3.5">
              <div className="min-w-0 flex-1">
                <h3 id="pdf-preview-title" className="truncate font-serif text-base font-semibold text-[#102340] sm:text-lg">
                  {previewResource.title}
                </h3>
                <p className="truncate text-xs text-[#697586]">
                  {previewResource.contributorName} · {previewResource.contributorLabel}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(previewResource)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#102340] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0B1930]"
                >
                  <Download className="h-3.5 w-3.5 text-[#C8A95B]" />
                  <span className="hidden sm:inline">Download PDF</span>
                  <span className="sm:hidden">Save</span>
                </button>
                <button
                  type="button"
                  aria-label="Close PDF preview"
                  onClick={() => {
                    setPreviewResource(null);
                    setPreviewUrl(null);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-md text-[#697586] hover:bg-[#F7F8FA] hover:text-[#102340]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-[#F7F8FA]">
              <iframe
                title={`PDF preview of ${previewResource.title}`}
                src={previewUrl}
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
