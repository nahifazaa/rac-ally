import type { ContributorLabel, UserRole } from '../types/domain';

const BLOCKED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'sh', 'bash', 'ps1', 'msi', 'dll', 'so', 'dylib',
  'js', 'mjs', 'cjs', 'ts', 'jsx', 'tsx', 'html', 'htm', 'svg', 'php', 'py', 'rb', 'jar', 'apk',
]);

const VAULT_ALLOWED_MIME = new Set(['application/pdf']);
const IMAGE_ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const MAX_VAULT_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_COMMONS_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function getFileExtension(fileName: string): string {
  const parts = fileName.trim().toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function validateUploadFile(
  file: { name: string; size: number; type: string },
  purpose: 'vault_pdf' | 'commons_image'
): FileValidationResult {
  const ext = getFileExtension(file.name);
  if (!ext || BLOCKED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: 'Executable, script, and markup files are prohibited for campus safety.',
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'Selected file is empty.' };
  }

  if (purpose === 'vault_pdf') {
    if (ext !== 'pdf' || !VAULT_ALLOWED_MIME.has(file.type)) {
      return {
        valid: false,
        error: 'Only authorized PDF documents (.pdf) may be uploaded to the Vault.',
      };
    }
    if (file.size > MAX_VAULT_PDF_BYTES) {
      return {
        valid: false,
        error: 'PDF size exceeds the 15 MB institutional upload limit.',
      };
    }
    return { valid: true };
  }

  if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext) || !IMAGE_ALLOWED_MIME.has(file.type)) {
    return {
      valid: false,
      error: 'Only JPEG, PNG, or WebP images are permitted.',
    };
  }

  if (file.size > MAX_COMMONS_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image size exceeds the 5 MB upload limit.',
    };
  }

  return { valid: true };
}

export function generateSafeStoragePath(userId: string, originalFileName: string): string {
  const ext = getFileExtension(originalFileName) || 'bin';
  const safeExt = ext.replace(/[^a-z0-9]/g, '').slice(0, 6) || 'bin';
  const randomBytes = new Uint8Array(12);
  crypto.getRandomValues(randomBytes);
  const randomHex = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${userId}/${Date.now()}-${randomHex}.${safeExt}`;
}

export function generateTrackingToken(prefix = 'RAC'): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let body = '';
  for (let i = 0; i < bytes.length; i++) {
    if (i > 0 && i % 4 === 0) body += '-';
    body += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}-${body}`;
}

export async function hashTrackingToken(token: string): Promise<string> {
  const normalized = token.trim().toUpperCase();
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(normalized));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Resolves the trusted contributor badge strictly from verified DB roles.
 * Never trusts client-supplied badge labels.
 */
export function resolveContributorLabel(
  roles: UserRole[],
  isVerifiedFaculty: boolean
): { snapshotRole: UserRole; label: ContributorLabel; initialStatus: 'approved' | 'pending_approval' } {
  if (roles.includes('admin')) {
    return {
      snapshotRole: 'admin',
      label: 'Official Resource',
      initialStatus: 'approved',
    };
  }
  if (roles.includes('faculty') && isVerifiedFaculty) {
    return {
      snapshotRole: 'faculty',
      label: 'Verified Faculty',
      initialStatus: 'approved',
    };
  }
  if (roles.includes('welfare_officer')) {
    return {
      snapshotRole: 'welfare_officer',
      label: 'Official Resource',
      initialStatus: 'approved',
    };
  }
  return {
    snapshotRole: 'student',
    label: 'Student Contribution',
    initialStatus: 'pending_approval',
  };
}

export function labelFromSnapshotRole(role: UserRole): ContributorLabel {
  if (role === 'faculty') return 'Verified Faculty';
  if (role === 'admin' || role === 'welfare_officer') return 'Official Resource';
  return 'Student Contribution';
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
