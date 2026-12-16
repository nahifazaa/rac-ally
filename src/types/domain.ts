export type UserRole = 'student' | 'faculty' | 'admin' | 'welfare_officer';

export type ContributorLabel =
  | 'Verified Faculty'
  | 'Student Contribution'
  | 'Official Resource';

export interface Department {
  id: string;
  code: string;
  name: string;
  subjects: string[];
}

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  departmentId: string | null;
  departmentName?: string;
  academicYear: string | null;
  facultyDesignation: string | null;
  avatarUrl: string | null;
  isVerifiedFaculty: boolean;
  roles: UserRole[];
  createdAt: string;
}

export interface UserPreferences {
  notifyResourceUpdates: boolean;
  notifyBookReservations: boolean;
  notifyClaimUpdates: boolean;
  reducedMotion: boolean;
}

export type ResourceType =
  | 'Question Paper'
  | 'Lecture Notes'
  | 'Reference Material'
  | 'Practical Manual'
  | 'Presentation'
  | 'Model Question Paper'
  | 'Revision Material'
  | 'Authorized Document';

export type ApprovalStatus = 'pending_approval' | 'approved' | 'rejected' | 'removed';

export interface AcademicResource {
  id: string;
  title: string;
  description: string;
  departmentId: string;
  departmentName: string;
  academicYear: string;
  semester: string;
  subject: string;
  resourceType: ResourceType;
  storagePath: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  uploadedBy: string;
  contributorName: string;
  contributorRoleSnapshot: UserRole;
  contributorLabel: ContributorLabel;
  status: ApprovalStatus;
  createdAt: string;
  isDemoFixture?: boolean;
  demoBlobUrl?: string;
}

export type BookCondition = 'Like New' | 'Good' | 'Fair' | 'Usable';
export type BookItemType = 'Textbook' | 'Calculator' | 'Lab Essential' | 'Reference Guide';
export type BookStatus = 'pending_approval' | 'available' | 'reserved' | 'collected' | 'removed';

export interface BookDonation {
  id: string;
  title: string;
  author: string;
  itemType: BookItemType;
  departmentId: string;
  departmentName: string;
  semester: string;
  condition: BookCondition;
  description: string;
  photoPath: string | null;
  donatedBy: string;
  donorName: string;
  status: BookStatus;
  createdAt: string;
}

export interface BookReservation {
  id: string;
  donationId: string;
  donationTitle: string;
  reservedBy: string;
  reservedByName: string;
  status: 'active' | 'collected' | 'cancelled';
  collectionCode: string;
  reservedAt: string;
  collectedAt: string | null;
}

export type LostFoundType = 'lost' | 'found';
export type LostFoundCategory =
  | 'ID & Cards'
  | 'Electronics'
  | 'Books & Notes'
  | 'Keys & Accessories'
  | 'Bags & Bottles'
  | 'Other';
export type LostFoundStatus = 'open' | 'claim_pending' | 'resolved' | 'removed';

export interface LostFoundItem {
  id: string;
  itemName: string;
  reportType: LostFoundType;
  category: LostFoundCategory;
  description: string;
  campusLocation: string;
  eventDate: string;
  photoPath: string | null;
  reportedBy: string;
  reporterName: string;
  status: LostFoundStatus;
  createdAt: string;
}

export interface ItemClaim {
  id: string;
  itemId: string;
  itemName: string;
  claimantId: string;
  claimantName: string;
  proofDescription: string;
  status: 'pending' | 'verified' | 'rejected';
  createdAt: string;
}

export type GrievanceCategory =
  | 'Academic Support'
  | 'Campus Facilities'
  | 'Hygiene & Sanitation'
  | 'Library & Resources'
  | 'Accessibility'
  | 'Student Welfare'
  | 'Suggestions & Feedback'
  | 'Other'
  | 'Drinking water'
  | 'Hygiene'
  | 'Washrooms'
  | 'Classroom facilities'
  | 'Campus accessibility'
  | 'Infrastructure'
  | 'Academic resources'
  | 'General suggestions';

export type ReportStatus = 'submitted' | 'acknowledged' | 'under_review' | 'resolved';

export interface ReportUpdate {
  id: string;
  status: ReportStatus;
  note: string;
  createdAt: string;
}

export interface Grievance {
  id: string;
  category: GrievanceCategory;
  subject: string;
  description: string;
  location: string;
  assignedOffice: string;
  assignedTo?: string | null;
  isAnonymous: boolean;
  submittedBy: string | null;
  trackingTokenHash: string;
  status: ReportStatus;
  isDemonstration: boolean;
  updates: ReportUpdate[];
  createdAt: string;
}

export type SafetyIncidentType = 'Ragging' | 'Bullying' | 'Harassment' | 'Discrimination' | 'Other';

export interface PredefinedSafetyScenario {
  id: string;
  title: string;
  incidentType: SafetyIncidentType;
  location: string;
  summary: string;
  guidanceNote: string;
}

export interface InternalCaseNote {
  id: string;
  reportId: string;
  note: string;
  authorId: string | null;
  authorName?: string;
  createdAt: string;
}

export interface SafetyReport {
  id: string;
  incidentType: SafetyIncidentType;
  summary: string;
  location: string;
  incidentDate: string;
  isAnonymous: boolean;
  submittedBy: string | null;
  trackingTokenHash: string;
  status: ReportStatus;
  isDemonstration: boolean;
  updates: ReportUpdate[];
  internalNotes?: InternalCaseNote[];
  createdAt: string;
}

export type SupportContactGroup =
  | 'college_office'
  | 'anti_ragging'
  | 'welfare_officers'
  | 'counsellors'
  | 'department_contacts'
  | 'external_helplines';

export interface SupportContact {
  id: string;
  groupKey: SupportContactGroup;
  title: string;
  roleLabel: string;
  phone: string | null;
  email: string | null;
  availability: string;
  sortOrder: number;
  isConfigured: boolean;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}
