import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attemptAtomicBookReservation,
  canAccessSafeCampusReports,
  canSignInToPortal,
  CONCERN_CATEGORIES,
  filterContactsForGuidance,
  filterVaultResources,
  filterVisibleSafetyReports,
  filterWelfareCases,
  formatCaseReference,
  formatReportStatusLabel,
  formatSupabaseSchemaOrRlsError,
  getDefaultOfficeForConcernCategory,
  getDefaultWorkspaceForRoles,
  getForwardWelfareStatuses,
  getUserActivitySummary,
  getWelfareCaseCounts,
  isValidGrievanceStatusTransition,
  PREDEFINED_SAFETY_SCENARIOS,
  resolveAdminSection,
  resolveWelfareSection,
  sanitizeSafetyReportForTracking,
  validateConcernForm,
  verifyAuthenticatedAccountRecord,
} from './workflows';
import type {
  AcademicResource,
  BookDonation,
  BookReservation,
  Grievance,
  SafetyReport,
  SupportContact,
} from '../types/domain';

test('attemptAtomicBookReservation prevents duplicate and self-reservations', () => {
  const donations: BookDonation[] = [
    {
      id: 'bk-1',
      title: 'Operating System Concepts',
      author: 'Silberschatz',
      itemType: 'Textbook',
      departmentId: 'dept-cs',
      departmentName: 'Computer Science',
      semester: 'Semester 4',
      condition: 'Good',
      description: 'Clean copy.',
      photoPath: null,
      donatedBy: 'donor-1',
      donorName: 'Amina K.',
      status: 'available',
      createdAt: '2026-10-01T00:00:00Z',
    },
  ];
  const reservations: BookReservation[] = [];

  // Self reservation blocked
  const selfTry = attemptAtomicBookReservation(donations, reservations, 'bk-1', 'donor-1', 'Amina K.');
  assert.equal(selfTry.ok, false);

  // First valid reservation succeeds
  const firstTry = attemptAtomicBookReservation(donations, reservations, 'bk-1', 'student-2', 'Zayd M.');
  assert.equal(firstTry.ok, true);
  if (!firstTry.ok) return;
  assert.equal(firstTry.donations[0].status, 'reserved');
  assert.equal(firstTry.reservations.length, 1);

  // Duplicate reservation fails
  const secondTry = attemptAtomicBookReservation(
    firstTry.donations,
    firstTry.reservations,
    'bk-1',
    'student-3',
    'Hana R.'
  );
  assert.equal(secondTry.ok, false);
});

test('anonymous grievances never appear in authenticated user activity', () => {
  const grievances: Grievance[] = [
    {
      id: 'g-anon',
      category: 'Campus Facilities',
      subject: 'Water cooler filter needs cleaning',
      description: 'Second floor cooler water tastes metallic.',
      location: 'Science Wing, Floor 2',
      assignedOffice: 'Campus Facilities & Maintenance Office',
      isAnonymous: true,
      submittedBy: null,
      trackingTokenHash: 'hash-1',
      status: 'submitted',
      isDemonstration: false,
      updates: [],
      createdAt: '2026-10-02T00:00:00Z',
    },
    {
      id: 'g-conf',
      category: 'Academic Support',
      subject: 'Projector cable loose in Room 204',
      description: 'HDMI port flickers during lectures.',
      location: 'Room 204',
      assignedOffice: 'Academic Affairs & Department Coordination',
      isAnonymous: false,
      submittedBy: 'student-1',
      trackingTokenHash: 'hash-2',
      status: 'acknowledged',
      isDemonstration: false,
      updates: [],
      createdAt: '2026-10-03T00:00:00Z',
    },
  ];

  const activity = getUserActivitySummary({
    userId: 'student-1',
    resources: [],
    donations: [],
    reservations: [],
    lostFoundItems: [],
    grievances,
  });

  assert.equal(activity.myConfidentialGrievances.length, 1);
  assert.equal(activity.myConfidentialGrievances[0].id, 'g-conf');
});

test('Safe Campus reports are accessible ONLY to designated welfare_officer role', () => {
  const reports: SafetyReport[] = [
    {
      id: 'sr-1',
      incidentType: 'Bullying',
      summary: 'Demonstration record',
      location: 'Main Corridor',
      incidentDate: '2026-10-01',
      isAnonymous: true,
      submittedBy: null,
      trackingTokenHash: 'hash-sr',
      status: 'under_review',
      isDemonstration: true,
      updates: [],
      createdAt: '2026-10-01T00:00:00Z',
    },
  ];

  assert.equal(canAccessSafeCampusReports(['admin']), false);
  assert.equal(canAccessSafeCampusReports(['student']), false);
  assert.equal(canAccessSafeCampusReports(['welfare_officer']), true);
  assert.equal(filterVisibleSafetyReports(reports, ['admin']).length, 0);
  assert.equal(filterVisibleSafetyReports(reports, ['welfare_officer']).length, 1);
});

test('filterVaultResources enforces hierarchy and pending visibility rules', () => {
  const resources: AcademicResource[] = [
    {
      id: 'r-1',
      title: 'DBMS 2024 Question Paper',
      description: 'End-semester question paper',
      departmentId: 'dept-cs',
      departmentName: 'Computer Science',
      academicYear: 'Second Year',
      semester: 'Semester 4',
      subject: 'Database Management Systems',
      resourceType: 'Question Paper',
      storagePath: 'u1/dbms.pdf',
      fileName: 'dbms.pdf',
      fileSizeBytes: 120_000,
      mimeType: 'application/pdf',
      uploadedBy: 'faculty-1',
      contributorName: 'Dr. Farooq Ahmad',
      contributorRoleSnapshot: 'faculty',
      contributorLabel: 'Verified Faculty',
      status: 'approved',
      createdAt: '2026-10-01T00:00:00Z',
    },
    {
      id: 'r-2',
      title: 'Pending Student Revision Sheet',
      description: 'Draft revision notes',
      departmentId: 'dept-cs',
      departmentName: 'Computer Science',
      academicYear: 'Second Year',
      semester: 'Semester 4',
      subject: 'Database Management Systems',
      resourceType: 'Revision Material',
      storagePath: 'u2/rev.pdf',
      fileName: 'rev.pdf',
      fileSizeBytes: 80_000,
      mimeType: 'application/pdf',
      uploadedBy: 'student-1',
      contributorName: 'Nadia Khan',
      contributorRoleSnapshot: 'student',
      contributorLabel: 'Student Contribution',
      status: 'pending_approval',
      createdAt: '2026-10-02T00:00:00Z',
    },
  ];

  const baseFilter = {
    departmentId: 'dept-cs',
    academicYear: '',
    semester: '',
    subject: '',
    resourceType: '',
    searchQuery: '',
  };

  // Other student sees only approved
  assert.equal(filterVaultResources(resources, baseFilter, 'student-99', false).length, 1);
  // Uploader sees their own pending item
  assert.equal(filterVaultResources(resources, baseFilter, 'student-1', false).length, 2);
  // Search query narrows correctly
  assert.equal(
    filterVaultResources(resources, { ...baseFilter, searchQuery: 'Farooq' }, 'student-1', false).length,
    1
  );
});

test('portal entry and role-based workspace routing prevent privilege escalation', () => {
  // Students and verified faculty share Campus Login and land on Home (/)
  assert.equal(canSignInToPortal(['student'], 'campus'), true);
  assert.equal(canSignInToPortal(['faculty'], 'campus'), true);
  assert.equal(getDefaultWorkspaceForRoles(['student']), '/');
  assert.equal(getDefaultWorkspaceForRoles(['faculty']), '/');

  // Selecting Administration Login must never authorize students or faculty
  assert.equal(canSignInToPortal(['student'], 'admin'), false);
  assert.equal(canSignInToPortal(['faculty'], 'admin'), false);
  assert.equal(canSignInToPortal([], 'admin'), false);

  // Authorized admin & welfare officer land in their dedicated workspaces
  assert.equal(canSignInToPortal(['admin'], 'admin'), true);
  assert.equal(canSignInToPortal(['welfare_officer'], 'admin'), true);
  assert.equal(getDefaultWorkspaceForRoles(['admin']), '/admin');
  assert.equal(getDefaultWorkspaceForRoles(['welfare_officer']), '/welfare');
  assert.equal(getDefaultWorkspaceForRoles(['faculty', 'welfare_officer']), '/welfare');

  assert.equal(resolveAdminSection(undefined), 'overview');
  assert.equal(resolveAdminSection('approvals'), 'approvals');
  assert.equal(resolveAdminSection('REPORTS'), 'reports');
  assert.equal(resolveAdminSection('unknown-route'), 'overview');
});

test('verifyAuthenticatedAccountRecord rejects missing profile or missing roles with clear messages', () => {
  const noProfile = verifyAuthenticatedAccountRecord({
    hasProfile: false,
    roles: ['student'],
    portal: 'campus',
  });
  assert.equal(noProfile.ok, false);
  if (!noProfile.ok) {
    assert.match(noProfile.error, /institutional profile/i);
  }

  const noRoles = verifyAuthenticatedAccountRecord({
    hasProfile: true,
    roles: [],
    portal: 'campus',
  });
  assert.equal(noRoles.ok, false);
  if (!noRoles.ok) {
    assert.match(noRoles.error, /campus role/i);
  }

  const studentCampusOk = verifyAuthenticatedAccountRecord({
    hasProfile: true,
    roles: ['student'],
    portal: 'campus',
  });
  assert.equal(studentCampusOk.ok, true);

  const studentAdminDenied = verifyAuthenticatedAccountRecord({
    hasProfile: true,
    roles: ['student'],
    portal: 'admin',
  });
  assert.equal(studentAdminDenied.ok, false);

  const missingTableMsg = formatSupabaseSchemaOrRlsError({ code: 'PGRST205', message: 'schema cache' }, 'profiles');
  assert.match(missingTableMsg, /setup incomplete/i);

  const rlsMsg = formatSupabaseSchemaOrRlsError({ code: '42501', message: 'permission denied' }, 'user roles');
  assert.match(rlsMsg, /permission/i);
});

test('concern validation requires category selection, subject, and description', () => {
  assert.equal(CONCERN_CATEGORIES.length, 8);
  assert.ok(!CONCERN_CATEGORIES.includes('Drinking water'));

  const missing = validateConcernForm({ category: '', subject: 'Hi', description: 'Short' });
  assert.ok(missing.category);
  assert.ok(missing.subject);
  assert.ok(missing.description);

  const valid = validateConcernForm({
    category: 'Hygiene & Sanitation',
    subject: 'Washroom soap dispenser empty',
    description: 'Second floor east washroom needs refilling before afternoon sessions.',
  });
  assert.deepEqual(valid, {});
  assert.equal(getDefaultOfficeForConcernCategory('Hygiene & Sanitation'), 'Campus Hygiene & Sanitation Desk');
  assert.equal(getDefaultOfficeForConcernCategory('Library & Resources'), 'Academic Library & Vault Desk');
});

test('report status transitions enforce forward progression and clean labels', () => {
  assert.equal(isValidGrievanceStatusTransition('submitted', 'acknowledged'), true);
  assert.equal(isValidGrievanceStatusTransition('acknowledged', 'under_review'), true);
  assert.equal(isValidGrievanceStatusTransition('under_review', 'resolved'), true);
  assert.equal(isValidGrievanceStatusTransition('under_review', 'submitted'), false);
  assert.equal(isValidGrievanceStatusTransition('resolved', 'acknowledged'), false);
  assert.equal(formatReportStatusLabel('under_review'), 'Under Review');
});

test('Safe Campus scenarios remain fictional-only and guidance filters only configured contacts', () => {
  assert.ok(PREDEFINED_SAFETY_SCENARIOS.length >= 2);
  for (const s of PREDEFINED_SAFETY_SCENARIOS) {
    assert.match(s.summary, /fictional/i);
  }

  const contacts: SupportContact[] = [
    {
      id: 'c1',
      groupKey: 'counsellors',
      title: 'Campus Counselling Cell',
      roleLabel: 'Student Well-Being',
      phone: null,
      email: null,
      availability: '',
      sortOrder: 1,
      isConfigured: false,
    },
    {
      id: 'c2',
      groupKey: 'department_contacts',
      title: 'Academic Coordinator',
      roleLabel: 'Academic Support',
      phone: '0484-555-0101',
      email: null,
      availability: 'Mon–Fri, 10 AM – 4 PM',
      sortOrder: 2,
      isConfigured: true,
    },
  ];
  const filtered = filterContactsForGuidance(contacts, ['counsellors', 'department_contacts']);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'c2');
});

test('Welfare Officer workspace sections, counts, filtering, and lifecycle movement work accurately', () => {
  assert.equal(resolveWelfareSection(undefined), 'overview');
  assert.equal(resolveWelfareSection('ACTIVE'), 'active');
  assert.equal(resolveWelfareSection('resolved'), 'resolved');
  assert.equal(resolveWelfareSection('profile'), 'profile');
  assert.equal(resolveWelfareSection('custody'), 'overview');

  const uuidId = 'a1b2c3d4-1111-2222-3333-444455556666';
  assert.equal(formatCaseReference(uuidId), 'SC-A1B2C3D4');

  const sampleCases: SafetyReport[] = [
    {
      id: uuidId,
      incidentType: 'Bullying',
      summary: 'Corridor intimidation demonstration case.',
      location: 'East Stairwell',
      incidentDate: '2026-12-01',
      isAnonymous: true,
      submittedBy: null,
      trackingTokenHash: 'h1',
      status: 'submitted',
      isDemonstration: true,
      updates: [{ id: 'u1', status: 'submitted', note: 'Intake logged.', createdAt: '2026-12-01T08:00:00Z' }],
      internalNotes: [
        {
          id: 'in1',
          reportId: uuidId,
          note: 'Private officer follow-up scheduled.',
          authorId: 'wo-1',
          createdAt: '2026-12-01T09:00:00Z',
        },
      ],
      createdAt: '2026-12-01T08:00:00Z',
    },
    {
      id: 'b2c3d4e5-1111-2222-3333-444455556666',
      incidentType: 'Ragging',
      summary: 'North Courtyard orientation coercion demonstration.',
      location: 'North Courtyard',
      incidentDate: '2026-12-03',
      isAnonymous: false,
      submittedBy: 'stu-1',
      trackingTokenHash: 'h2',
      status: 'under_review',
      isDemonstration: true,
      updates: [],
      createdAt: '2026-12-03T10:00:00Z',
    },
    {
      id: 'c3d4e5f6-1111-2222-3333-444455556666',
      incidentType: 'Discrimination',
      summary: 'Lab group exclusion resolved demonstration.',
      location: 'CS Lab B',
      incidentDate: '2026-11-28',
      isAnonymous: true,
      submittedBy: null,
      trackingTokenHash: 'h3',
      status: 'resolved',
      isDemonstration: true,
      updates: [{ id: 'u3', status: 'resolved', note: 'Resolved.', createdAt: '2026-11-29T12:00:00Z' }],
      createdAt: '2026-11-28T09:00:00Z',
    },
  ];

  const counts = getWelfareCaseCounts(sampleCases);
  assert.deepEqual(counts, {
    total: 3,
    submitted: 1,
    acknowledged: 0,
    underReview: 1,
    resolved: 1,
    active: 2,
  });

  // Active cases exclude resolved and sort newest first by default
  const activeNewest = filterWelfareCases(sampleCases, { scope: 'active' });
  assert.deepEqual(
    activeNewest.map((c) => c.id),
    ['b2c3d4e5-1111-2222-3333-444455556666', uuidId]
  );

  // Oldest first chronological sort
  const activeOldest = filterWelfareCases(sampleCases, { scope: 'active', sortOrder: 'oldest' });
  assert.deepEqual(
    activeOldest.map((c) => c.id),
    [uuidId, 'b2c3d4e5-1111-2222-3333-444455556666']
  );

  // Search by formatted Reference ID + category + status
  assert.equal(
    filterWelfareCases(sampleCases, { scope: 'active', searchQuery: 'SC-A1B2C3D4' }).length,
    1
  );
  assert.equal(
    filterWelfareCases(sampleCases, { scope: 'active', category: 'Ragging', status: 'under_review' }).length,
    1
  );

  // Resolving an active case moves it out of Active Cases and into Resolved Cases with history preserved
  const afterResolve = sampleCases.map((c) =>
    c.id === uuidId
      ? {
          ...c,
          status: 'resolved' as const,
          updates: [
            ...c.updates,
            { id: 'u2', status: 'resolved' as const, note: 'Resolved cleanly.', createdAt: '2026-12-04T11:00:00Z' },
          ],
        }
      : c
  );
  assert.equal(filterWelfareCases(afterResolve, { scope: 'active' }).length, 1);
  const resolvedList = filterWelfareCases(afterResolve, { scope: 'resolved' });
  assert.equal(resolvedList.length, 2);
  const resolvedTarget = resolvedList.find((c) => c.id === uuidId);
  assert.ok(resolvedTarget);
  assert.equal(resolvedTarget.updates.length, 2);

  // Forward-only status progression
  assert.deepEqual(getForwardWelfareStatuses('submitted'), ['acknowledged', 'under_review', 'resolved']);
  assert.deepEqual(getForwardWelfareStatuses('acknowledged'), ['under_review', 'resolved']);
  assert.deepEqual(getForwardWelfareStatuses('under_review'), ['resolved']);
  assert.deepEqual(getForwardWelfareStatuses('resolved'), []);

  // Tracking lookup sanitization NEVER leaks private internal notes or sensitive metadata
  const tracked = sanitizeSafetyReportForTracking(sampleCases[0]);
  assert.deepEqual(tracked.internalNotes, []);
  assert.equal(tracked.summary, '');
  assert.equal(tracked.updates.length, 1);
});
