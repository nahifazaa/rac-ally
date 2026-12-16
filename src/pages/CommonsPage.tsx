import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookMarked,
  CheckCircle2,
  MapPin,
  PackageCheck,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { FileUploadField } from '../components/FileUploadField';
import { StorageImage } from '../components/StorageImage';
import { useApp } from '../context/AppContext';
import type {
  BookCondition,
  BookItemType,
  LostFoundCategory,
  LostFoundItem,
  LostFoundType,
} from '../types/domain';
import { validateUploadFile } from '../utils/security';

const ITEM_TYPES: BookItemType[] = ['Textbook', 'Calculator', 'Lab Essential', 'Reference Guide'];
const BOOK_CONDITIONS: BookCondition[] = ['Like New', 'Good', 'Fair', 'Usable'];
const SEMESTERS = ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6'];
const LF_CATEGORIES: LostFoundCategory[] = [
  'ID & Cards',
  'Electronics',
  'Books & Notes',
  'Keys & Accessories',
  'Bags & Bottles',
  'Other',
];

export const CommonsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentUser,
    departments,
    donations,
    reservations,
    lostFoundItems,
    claims,
    donateBook,
    reserveBook,
    reportLostFound,
    submitItemClaim,
  } = useApp();

  const initialTab = searchParams.get('tab') === 'lost-found' ? 'lost-found' : 'book-bank';
  const [activeTab, setActiveTab] = useState<'book-bank' | 'lost-found'>(initialTab);
  const [showDonateForm, setShowDonateForm] = useState(searchParams.get('donate') === '1');
  const [showLostFoundForm, setShowLostFoundForm] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'lost-found') setActiveTab('lost-found');
    if (tabParam === 'book-bank') setActiveTab('book-bank');
    if (searchParams.get('donate') === '1') {
      setActiveTab('book-bank');
      setShowDonateForm(true);
    }
  }, [searchParams]);

  const [bookSearch, setBookSearch] = useState('');
  const [bookDeptFilter, setBookDeptFilter] = useState('');
  const [bookStatusFilter, setBookStatusFilter] = useState<'all' | 'available' | 'reserved'>('all');
  const [actionBanner, setActionBanner] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [bTitle, setBTitle] = useState('');
  const [bAuthor, setBAuthor] = useState('');
  const [bItemType, setBItemType] = useState<BookItemType>('Textbook');
  const [bDeptId, setBDeptId] = useState(departments[0]?.id || '');
  const [bSemester, setBSemester] = useState(SEMESTERS[0]);
  const [bCondition, setBCondition] = useState<BookCondition>('Good');
  const [bDescription, setBDescription] = useState('');
  const [bPhoto, setBPhoto] = useState<File | null>(null);
  const [bProgress, setBProgress] = useState<number | null>(null);
  const [bSubmitting, setBSubmitting] = useState(false);
  const [bErrors, setBErrors] = useState<{ title?: string; description?: string; photo?: string }>({});

  const [lfSearch, setLfSearch] = useState('');
  const [lfTypeFilter, setLfTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [lfCatFilter, setLfCatFilter] = useState('');
  const [lfName, setLfName] = useState('');
  const [lfReportType, setLfReportType] = useState<LostFoundType>('found');
  const [lfCategory, setLfCategory] = useState<LostFoundCategory>('Books & Notes');
  const [lfLocation, setLfLocation] = useState('');
  const [lfDate, setLfDate] = useState(new Date().toISOString().slice(0, 10));
  const [lfDesc, setLfDesc] = useState('');
  const [lfPhoto, setLfPhoto] = useState<File | null>(null);
  const [lfProgress, setLfProgress] = useState<number | null>(null);
  const [lfSubmitting, setLfSubmitting] = useState(false);
  const [lfErrors, setLfErrors] = useState<{
    itemName?: string;
    campusLocation?: string;
    eventDate?: string;
    description?: string;
    photo?: string;
  }>({});

  const [claimTarget, setClaimTarget] = useState<LostFoundItem | null>(null);
  const [claimProof, setClaimProof] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSubmitting, setClaimSubmitting] = useState(false);

  const visibleDonations = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return donations.filter((d) => {
      const visible =
        d.status === 'available' ||
        d.status === 'reserved' ||
        d.status === 'collected' ||
        (currentUser && d.donatedBy === currentUser.id) ||
        Boolean(currentUser?.roles.includes('admin'));
      if (!visible || d.status === 'removed') return false;
      if (bookDeptFilter && d.departmentId !== bookDeptFilter) return false;
      if (bookStatusFilter !== 'all' && d.status !== bookStatusFilter) return false;
      if (q) {
        const text = `${d.title} ${d.author} ${d.departmentName} ${d.description}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [donations, bookSearch, bookDeptFilter, bookStatusFilter, currentUser]);

  const visibleLostFound = useMemo(() => {
    const q = lfSearch.trim().toLowerCase();
    return lostFoundItems.filter((item) => {
      if (item.status === 'removed') return false;
      if (lfTypeFilter !== 'all' && item.reportType !== lfTypeFilter) return false;
      if (lfCatFilter && item.category !== lfCatFilter) return false;
      if (q) {
        const text = `${item.itemName} ${item.description} ${item.campusLocation} ${item.category}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [lostFoundItems, lfSearch, lfTypeFilter, lfCatFilter]);

  const switchTab = (tab: 'book-bank' | 'lost-found') => {
    setActiveTab(tab);
    setActionBanner(null);
    setSearchParams({ tab });
  };

  const handleDonateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bSubmitting) return;
    setActionBanner(null);

    const errs: { title?: string; description?: string; photo?: string } = {};
    if (bTitle.trim().length < 2) {
      errs.title = 'Please enter the book or essential title (at least 2 characters).';
    }
    if (!bDescription.trim()) {
      errs.description = 'Please enter a short description of edition or condition.';
    }
    if (bPhoto) {
      const check = validateUploadFile(bPhoto, 'commons_image');
      if (!check.valid) errs.photo = check.error || 'Invalid image file.';
    }
    if (Object.keys(errs).length > 0) {
      setBErrors(errs);
      return;
    }
    setBErrors({});

    setBSubmitting(true);
    setBProgress(20);
    const res = await donateBook({
      title: bTitle,
      author: bAuthor,
      itemType: bItemType,
      departmentId: bDeptId || departments[0]?.id || '',
      semester: bSemester,
      condition: bCondition,
      description: bDescription,
      photoFile: bPhoto,
      onProgress: (pct) => setBProgress(pct),
    });
    setBSubmitting(false);
    setBProgress(null);
    if (!res.ok) {
      setActionBanner({ type: 'err', msg: res.error || 'Unable to submit donation.' });
      return;
    }
    setBTitle('');
    setBAuthor('');
    setBDescription('');
    setBPhoto(null);
    setShowDonateForm(false);
    setActionBanner({
      type: 'ok',
      msg: 'Contribution submitted for college office review before opening for free reservation.',
    });
  };

  const handleReserve = async (donationId: string) => {
    setActionBanner(null);
    const res = await reserveBook(donationId);
    if (!res.ok || !res.data) {
      setActionBanner({ type: 'err', msg: res.error || 'Unable to reserve item.' });
      return;
    }
    setActionBanner({
      type: 'ok',
      msg: `Reserved "${res.data.donationTitle}". Present collection code ${res.data.collectionCode} at the college office to collect it free of charge.`,
    });
  };

  const handleLostFoundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lfSubmitting) return;
    setActionBanner(null);

    const errs: typeof lfErrors = {};
    if (lfName.trim().length < 2) errs.itemName = 'Please enter an item name (at least 2 characters).';
    if (!lfDate) errs.eventDate = 'Please select the date observed.';
    if (!lfLocation.trim()) errs.campusLocation = 'Please specify where on campus the item was lost or found.';
    if (!lfDesc.trim()) errs.description = 'Please enter a short appearance description.';
    if (lfPhoto) {
      const check = validateUploadFile(lfPhoto, 'commons_image');
      if (!check.valid) errs.photo = check.error || 'Invalid image file.';
    }
    if (Object.keys(errs).length > 0) {
      setLfErrors(errs);
      return;
    }
    setLfErrors({});

    setLfSubmitting(true);
    setLfProgress(20);
    const res = await reportLostFound({
      itemName: lfName,
      reportType: lfReportType,
      category: lfCategory,
      description: lfDesc,
      campusLocation: lfLocation,
      eventDate: lfDate,
      photoFile: lfPhoto,
      onProgress: (pct) => setLfProgress(pct),
    });
    setLfSubmitting(false);
    setLfProgress(null);
    if (!res.ok) {
      setActionBanner({ type: 'err', msg: res.error || 'Unable to post report.' });
      return;
    }
    setLfName('');
    setLfLocation('');
    setLfDesc('');
    setLfPhoto(null);
    setShowLostFoundForm(false);
    setActionBanner({
      type: 'ok',
      msg: 'Item posted to Lost & Found. Claims are verified by the college office.',
    });
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimTarget || claimSubmitting) return;
    setClaimError(null);
    if (claimProof.trim().length < 10) {
      setClaimError('Please provide at least 10 characters describing unique identifying marks or details.');
      return;
    }
    setClaimSubmitting(true);
    const res = await submitItemClaim(claimTarget.id, claimProof);
    setClaimSubmitting(false);
    if (!res.ok) {
      setClaimError(res.error || 'Unable to submit claim.');
      return;
    }
    setClaimProof('');
    setClaimTarget(null);
    setActionBanner({
      type: 'ok',
      msg: 'Ownership claim submitted. The college office will verify details before pickup.',
    });
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10 space-y-7">
      {/* Header & Clean Underline Tabs */}
      <header className="flex flex-col gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#94701E]">
            Student Community Exchange
          </p>
          <h1 className="font-serif text-[clamp(1.6rem,4vw,2.15rem)] font-semibold text-[#102340]">
            Campus Commons
          </h1>
          <p className="max-w-xl text-sm text-[#697586]">
            Free textbooks and study essentials passed forward between batches, alongside campus lost property coordination.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Commons sections"
          className="flex items-center gap-2 border-b border-[#E5E7EB] md:border-b-0"
        >
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'book-bank'}
            onClick={() => switchTab('book-bank')}
            className={`min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'book-bank'
                ? 'border-[#102340] text-[#102340]'
                : 'border-transparent text-[#697586] hover:text-[#102340]'
            }`}
          >
            Book Bank
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'lost-found'}
            onClick={() => switchTab('lost-found')}
            className={`min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'lost-found'
                ? 'border-[#102340] text-[#102340]'
                : 'border-transparent text-[#697586] hover:text-[#102340]'
            }`}
          >
            Lost &amp; Found
          </button>
        </div>
      </header>

      {actionBanner && (
        <div
          role={actionBanner.type === 'err' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 border-l-2 px-4 py-3 text-sm ${
            actionBanner.type === 'err'
              ? 'border-red-600 bg-red-50/70 text-red-800'
              : 'border-[#C8A95B] bg-[#F7F8FA] text-[#102340]'
          }`}
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#94701E]" />
          <span>{actionBanner.msg}</span>
        </div>
      )}

      {/* TAB 1: BOOK BANK */}
      {activeTab === 'book-bank' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#697586]">
              Free student-to-student sharing coordinated through the college office.
            </p>
            <button
              type="button"
              onClick={() => setShowDonateForm((v) => !v)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-4 py-2 text-center text-sm font-medium text-white hover:bg-[#0B1930] sm:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0 text-[#C8A95B]" />
              <span>Contribute a Book</span>
            </button>
          </div>

          {showDonateForm && (
            <section
              aria-label="Book Bank contribution form"
              className="border-y border-[#C8A95B]/60 bg-[#F7F8FA] px-4 py-6 sm:px-6"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                <div className="min-w-0">
                  <h2 className="font-serif text-xl font-semibold text-[#102340]">
                    Donate Textbook or Study Essential
                  </h2>
                  <p className="mt-0.5 text-xs text-[#697586]">
                    Contributions are reviewed by the college office before opening for reservation.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close donation form"
                  onClick={() => setShowDonateForm(false)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#697586] hover:bg-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {!currentUser ? (
                <div className="py-5 text-sm text-[#697586]">
                  Please{' '}
                  <Link to="/login" className="font-semibold text-[#102340] underline">
                    sign in
                  </Link>{' '}
                  to donate books or calculators.
                </div>
              ) : (
                <form noValidate onSubmit={handleDonateSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label htmlFor="bk-title" className="block text-xs font-semibold text-[#202938]">
                      Book / Item Title <span className="text-[#94701E]">*</span>
                    </label>
                    <input
                      id="bk-title"
                      type="text"
                      value={bTitle}
                      onChange={(e) => {
                        setBTitle(e.target.value);
                        setBErrors((p) => ({ ...p, title: undefined }));
                      }}
                      placeholder="e.g., Operating System Concepts"
                      className={`mt-1 w-full min-h-[44px] rounded-md border bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                        bErrors.title ? 'border-red-400' : 'border-[#E5E7EB]'
                      }`}
                    />
                    {bErrors.title && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {bErrors.title}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="bk-author" className="block text-xs font-semibold text-[#202938]">
                      Author / Brand
                    </label>
                    <input
                      id="bk-author"
                      type="text"
                      value={bAuthor}
                      onChange={(e) => setBAuthor(e.target.value)}
                      placeholder="e.g., Silberschatz or Casio"
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-type" className="block text-xs font-semibold text-[#202938]">
                      Item Type
                    </label>
                    <select
                      id="bk-type"
                      value={bItemType}
                      onChange={(e) => setBItemType(e.target.value as BookItemType)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      {ITEM_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bk-dept" className="block text-xs font-semibold text-[#202938]">
                      Department
                    </label>
                    <select
                      id="bk-dept"
                      value={bDeptId}
                      onChange={(e) => setBDeptId(e.target.value)}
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
                    <label htmlFor="bk-sem" className="block text-xs font-semibold text-[#202938]">
                      Semester
                    </label>
                    <select
                      id="bk-sem"
                      value={bSemester}
                      onChange={(e) => setBSemester(e.target.value)}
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
                    <label htmlFor="bk-cond" className="block text-xs font-semibold text-[#202938]">
                      Condition
                    </label>
                    <select
                      id="bk-cond"
                      value={bCondition}
                      onChange={(e) => setBCondition(e.target.value as BookCondition)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      {BOOK_CONDITIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="bk-desc" className="block text-xs font-semibold text-[#202938]">
                      Description &amp; Notes <span className="text-[#94701E]">*</span>
                    </label>
                    <textarea
                      id="bk-desc"
                      rows={2}
                      value={bDescription}
                      onChange={(e) => {
                        setBDescription(e.target.value);
                        setBErrors((p) => ({ ...p, description: undefined }));
                      }}
                      placeholder="Edition, condition notes, or included accessories."
                      className={`mt-1 w-full rounded-md border bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                        bErrors.description ? 'border-red-400' : 'border-[#E5E7EB]'
                      }`}
                    />
                    {bErrors.description && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {bErrors.description}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <FileUploadField
                      id="bk-photo"
                      label="Optional Photograph"
                      helperText="JPEG, PNG, or WebP images up to 5 MB."
                      kind="commons_image"
                      file={bPhoto}
                      onFileChange={(f) => {
                        setBPhoto(f);
                        setBErrors((p) => ({ ...p, photo: undefined }));
                      }}
                      externalError={bErrors.photo}
                      uploading={bSubmitting}
                      progress={bProgress}
                    />
                  </div>
                  <div className="flex flex-col-reverse gap-2.5 pt-2 sm:col-span-2 sm:flex-row sm:justify-end sm:gap-3">
                    <button
                      type="button"
                      onClick={() => setShowDonateForm(false)}
                      className="min-h-[44px] w-full rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-sm text-[#697586] sm:w-auto"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={bSubmitting}
                      className="min-h-[44px] w-full rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
                    >
                      {bSubmitting ? 'Submitting...' : 'Submit Donation'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* Filters */}
          <div className="grid gap-2.5 border-b border-[#E5E7EB] pb-5 sm:grid-cols-4">
            <div className="relative min-w-0 sm:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#697586]" />
              <input
                type="search"
                aria-label="Search Book Bank"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Search title, author, or department..."
                className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] py-2 pr-3 pl-9 text-sm focus:border-[#102340] focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter by department"
              value={bookDeptFilter}
              onChange={(e) => setBookDeptFilter(e.target.value)}
              className="w-full min-w-0 min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by availability"
              value={bookStatusFilter}
              onChange={(e) => setBookStatusFilter(e.target.value as 'all' | 'available' | 'reserved')}
              className="w-full min-w-0 min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
            </select>
          </div>

          {/* Flat List of Donations */}
          {visibleDonations.length === 0 ? (
            <div className="border-y border-[#E5E7EB] py-10 text-center text-sm text-[#697586]">
              No Book Bank items match your current filter.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {visibleDonations.map((book) => {
                const isOwn = currentUser?.id === book.donatedBy;
                const myReservation = reservations.find(
                  (r) => r.donationId === book.id && r.reservedBy === currentUser?.id
                );
                return (
                  <article
                    key={book.id}
                    className="flex flex-col gap-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:py-5"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-start">
                      {book.photoPath && (
                        <div className="w-full shrink-0 sm:w-32">
                          <StorageImage
                            photoPath={book.photoPath}
                            alt={`Photograph of ${book.title}`}
                            className="h-36 w-full rounded-sm border border-[#E5E7EB] object-cover sm:h-24 sm:w-32"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#697586]">
                          <span>
                            {book.itemType} · {book.departmentName} · {book.semester}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              book.status === 'available'
                                ? 'text-emerald-700'
                                : book.status === 'pending_approval'
                                ? 'text-[#94701E]'
                                : 'text-[#697586]'
                            }`}
                          >
                            {book.status === 'pending_approval'
                              ? 'Pending'
                              : book.status === 'available'
                              ? 'Available'
                              : book.status === 'reserved'
                              ? 'Reserved'
                              : 'Collected'}
                          </span>
                        </div>

                        <h3 className="font-serif text-lg font-semibold text-[#102340] break-words">
                          {book.title}
                          {book.author ? (
                            <span className="font-sans text-xs font-normal text-[#697586]">
                              {' '}— {book.author}
                            </span>
                          ) : null}
                        </h3>
                        <p className="text-sm text-[#202938]">{book.description}</p>
                        <p className="text-xs text-[#697586]">
                          Condition: <span className="font-medium text-[#202938]">{book.condition}</span> · Shared by {book.donorName}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 sm:self-center">
                      {myReservation ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#102340]">
                          <PackageCheck className="h-4 w-4 text-[#94701E]" />
                          Code: {myReservation.collectionCode}
                        </span>
                      ) : book.status === 'available' ? (
                        currentUser ? (
                          <button
                            type="button"
                            disabled={isOwn}
                            onClick={() => handleReserve(book.id)}
                            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-md bg-[#102340] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B1930] disabled:cursor-not-allowed disabled:bg-[#E5E7EB] disabled:text-[#697586] sm:w-auto"
                          >
                            <BookMarked className="h-3.5 w-3.5 text-[#C8A95B]" />
                            <span>{isOwn ? 'Your Contribution' : 'Reserve Free'}</span>
                          </button>
                        ) : (
                          <Link
                            to="/login"
                            className="inline-flex min-h-[42px] w-full items-center justify-center rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
                          >
                            Sign in to Reserve
                          </Link>
                        )
                      ) : (
                        <span className="text-xs text-[#697586]">Via College Office</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LOST & FOUND */}
      {activeTab === 'lost-found' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#697586]">
              Private contact details stay hidden. Ownership claims are verified by the college office.
            </p>
            <button
              type="button"
              onClick={() => setShowLostFoundForm((v) => !v)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#102340] px-4 py-2 text-center text-sm font-medium text-white hover:bg-[#0B1930] sm:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0 text-[#C8A95B]" />
              <span>Report Lost or Found Item</span>
            </button>
          </div>

          {showLostFoundForm && (
            <section
              aria-label="Lost and Found report form"
              className="border-y border-[#C8A95B]/60 bg-[#F7F8FA] px-4 py-6 sm:px-6"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                <h2 className="font-serif text-xl font-semibold text-[#102340]">
                  Report a Campus Belonging
                </h2>
                <button
                  type="button"
                  aria-label="Close Lost and Found form"
                  onClick={() => setShowLostFoundForm(false)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#697586] hover:bg-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {!currentUser ? (
                <div className="py-5 text-sm text-[#697586]">
                  Please{' '}
                  <Link to="/login" className="font-semibold text-[#102340] underline">
                    sign in
                  </Link>{' '}
                  to post a lost or found report.
                </div>
              ) : (
                <form noValidate onSubmit={handleLostFoundSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label htmlFor="lf-name" className="block text-xs font-semibold text-[#202938]">
                      Item Name <span className="text-[#94701E]">*</span>
                    </label>
                    <input
                      id="lf-name"
                      type="text"
                      value={lfName}
                      onChange={(e) => {
                        setLfName(e.target.value);
                        setLfErrors((p) => ({ ...p, itemName: undefined }));
                      }}
                      placeholder="e.g., Navy Canvas Pencil Case"
                      className={`mt-1 w-full min-h-[44px] rounded-md border bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                        lfErrors.itemName ? 'border-red-400' : 'border-[#E5E7EB]'
                      }`}
                    />
                    {lfErrors.itemName && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {lfErrors.itemName}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="lf-rtype" className="block text-xs font-semibold text-[#202938]">
                      Report Type
                    </label>
                    <select
                      id="lf-rtype"
                      value={lfReportType}
                      onChange={(e) => setLfReportType(e.target.value as LostFoundType)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      <option value="found">Found Item</option>
                      <option value="lost">Lost Item</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lf-cat" className="block text-xs font-semibold text-[#202938]">
                      Category
                    </label>
                    <select
                      id="lf-cat"
                      value={lfCategory}
                      onChange={(e) => setLfCategory(e.target.value as LostFoundCategory)}
                      className="mt-1 w-full min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
                    >
                      {LF_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lf-date" className="block text-xs font-semibold text-[#202938]">
                      Date Observed <span className="text-[#94701E]">*</span>
                    </label>
                    <input
                      id="lf-date"
                      type="date"
                      value={lfDate}
                      onChange={(e) => {
                        setLfDate(e.target.value);
                        setLfErrors((p) => ({ ...p, eventDate: undefined }));
                      }}
                      className={`mt-1 w-full min-h-[44px] rounded-md border bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                        lfErrors.eventDate ? 'border-red-400' : 'border-[#E5E7EB]'
                      }`}
                    />
                    {lfErrors.eventDate && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {lfErrors.eventDate}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="lf-loc" className="block text-xs font-semibold text-[#202938]">
                      Campus Location <span className="text-[#94701E]">*</span>
                    </label>
                    <input
                      id="lf-loc"
                      type="text"
                      value={lfLocation}
                      onChange={(e) => {
                        setLfLocation(e.target.value);
                        setLfErrors((p) => ({ ...p, campusLocation: undefined }));
                      }}
                      placeholder="e.g., Central Reading Hall, Floor 2"
                      className={`mt-1 w-full min-h-[44px] rounded-md border bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                        lfErrors.campusLocation ? 'border-red-400' : 'border-[#E5E7EB]'
                      }`}
                    />
                    {lfErrors.campusLocation && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {lfErrors.campusLocation}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="lf-desc" className="block text-xs font-semibold text-[#202938]">
                      Description (Omit personal phone numbers) <span className="text-[#94701E]">*</span>
                    </label>
                    <textarea
                      id="lf-desc"
                      rows={2}
                      value={lfDesc}
                      onChange={(e) => {
                        setLfDesc(e.target.value);
                        setLfErrors((p) => ({ ...p, description: undefined }));
                      }}
                      placeholder="General appearance, colour, and where it was placed or lost."
                      className={`mt-1 w-full rounded-md border bg-white px-3.5 py-2 text-sm focus:border-[#102340] focus:outline-none ${
                        lfErrors.description ? 'border-red-400' : 'border-[#E5E7EB]'
                      }`}
                    />
                    {lfErrors.description && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                        {lfErrors.description}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <FileUploadField
                      id="lf-photo"
                      label="Optional Photograph"
                      helperText="JPEG, PNG, or WebP images up to 5 MB."
                      kind="commons_image"
                      file={lfPhoto}
                      onFileChange={(f) => {
                        setLfPhoto(f);
                        setLfErrors((p) => ({ ...p, photo: undefined }));
                      }}
                      externalError={lfErrors.photo}
                      uploading={lfSubmitting}
                      progress={lfProgress}
                    />
                  </div>
                  <div className="flex flex-col-reverse gap-2.5 pt-2 sm:col-span-2 sm:flex-row sm:justify-end sm:gap-3">
                    <button
                      type="button"
                      onClick={() => setShowLostFoundForm(false)}
                      className="min-h-[44px] w-full rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-sm text-[#697586] sm:w-auto"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={lfSubmitting}
                      className="min-h-[44px] w-full rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
                    >
                      {lfSubmitting ? 'Posting...' : 'Post Item'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* Filters */}
          <div className="grid gap-2.5 border-b border-[#E5E7EB] pb-5 sm:grid-cols-4">
            <div className="relative min-w-0 sm:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#697586]" />
              <input
                type="search"
                aria-label="Search Lost and Found"
                value={lfSearch}
                onChange={(e) => setLfSearch(e.target.value)}
                placeholder="Search item, location, or description..."
                className="w-full min-h-[44px] rounded-md border border-[#E5E7EB] py-2 pr-3 pl-9 text-sm focus:border-[#102340] focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter Lost or Found"
              value={lfTypeFilter}
              onChange={(e) => setLfTypeFilter(e.target.value as 'all' | 'lost' | 'found')}
              className="w-full min-w-0 min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
            >
              <option value="all">Lost &amp; Found</option>
              <option value="found">Found Items</option>
              <option value="lost">Lost Items</option>
            </select>
            <select
              aria-label="Filter by category"
              value={lfCatFilter}
              onChange={(e) => setLfCatFilter(e.target.value)}
              className="w-full min-w-0 min-h-[44px] rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm focus:border-[#102340] focus:outline-none"
            >
              <option value="">All Categories</option>
              {LF_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Flat Items List */}
          {visibleLostFound.length === 0 ? (
            <div className="border-y border-[#E5E7EB] py-10 text-center text-sm text-[#697586]">
              No Lost &amp; Found reports match your filters.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {visibleLostFound.map((item) => {
                const alreadyClaimed = claims.some(
                  (c) => c.itemId === item.id && c.claimantId === currentUser?.id
                );
                return (
                  <article
                    key={item.id}
                    className="flex flex-col gap-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:py-5"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-start">
                      {item.photoPath && (
                        <div className="w-full shrink-0 sm:w-32">
                          <StorageImage
                            photoPath={item.photoPath}
                            alt={`Photograph of ${item.itemName}`}
                            className="h-36 w-full rounded-sm border border-[#E5E7EB] object-cover sm:h-24 sm:w-32"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                          <span className="font-semibold uppercase tracking-wider text-[#94701E]">
                            {item.reportType === 'found' ? 'Found' : 'Lost'} · {item.category}
                          </span>
                          <span aria-hidden="true" className="text-[#697586]">·</span>
                          <span className="font-medium text-[#102340]">
                            {item.status === 'open'
                              ? 'Open'
                              : item.status === 'claim_pending'
                              ? 'Under Review'
                              : 'Resolved'}
                          </span>
                        </div>

                        <h3 className="font-serif text-lg font-semibold text-[#102340] break-words">
                          {item.itemName}
                        </h3>
                        <p className="text-sm text-[#202938]">{item.description}</p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#697586]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#94701E]" />
                            {item.campusLocation}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Tag className="h-3.5 w-3.5 shrink-0" />
                            {item.eventDate}
                          </span>
                          <span>Reported by {item.reporterName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 sm:self-center">
                      {item.status === 'resolved' ? (
                        <span className="text-xs font-medium text-emerald-700">
                          Returned via Office
                        </span>
                      ) : currentUser ? (
                        alreadyClaimed ? (
                          <span className="text-xs font-medium text-[#94701E]">Claim Submitted</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setClaimTarget(item);
                              setClaimProof('');
                            }}
                            className="min-h-[42px] w-full rounded-md border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#102340] hover:border-[#C8A95B] sm:w-auto"
                          >
                            {item.reportType === 'found' ? 'Claim Ownership' : 'I Found This'}
                          </button>
                        )
                      ) : (
                        <Link
                          to="/login"
                          className="inline-flex min-h-[40px] items-center text-xs font-medium text-[#102340] underline underline-offset-4"
                        >
                          Sign in to Claim
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Ownership Claim Modal */}
      {claimTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="claim-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102340]/45 p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-md border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 id="claim-modal-title" className="font-serif text-xl font-semibold text-[#102340]">
                  Verify Ownership
                </h3>
                <p className="mt-1 text-xs text-[#697586] break-words">
                  Item: {claimTarget.itemName}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close claim dialog"
                onClick={() => setClaimTarget(null)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#697586] hover:bg-[#F7F8FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form noValidate onSubmit={handleClaimSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="claim-proof" className="block text-xs font-semibold text-[#202938]">
                  Identifying Details (Visible only to the college office) <span className="text-[#94701E]">*</span>
                </label>
                <textarea
                  id="claim-proof"
                  rows={3}
                  value={claimProof}
                  onChange={(e) => {
                    setClaimProof(e.target.value);
                    setClaimError(null);
                  }}
                  placeholder="Describe unique marks, contents inside, sticker, or initials."
                  className={`mt-1.5 w-full rounded-md border p-3 text-sm focus:border-[#102340] focus:outline-none ${
                    claimError ? 'border-red-400' : 'border-[#E5E7EB]'
                  }`}
                />
                {claimError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {claimError}
                  </p>
                )}
              </div>
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end sm:gap-3">
                <button
                  type="button"
                  onClick={() => setClaimTarget(null)}
                  className="min-h-[44px] w-full rounded-md border border-[#E5E7EB] px-4 py-2 text-sm text-[#697586] sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={claimSubmitting}
                  className="min-h-[44px] w-full rounded-md bg-[#102340] px-5 py-2 text-sm font-medium text-white hover:bg-[#0B1930] disabled:opacity-60 sm:w-auto"
                >
                  {claimSubmitting ? 'Submitting...' : 'Submit Claim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
