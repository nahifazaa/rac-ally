import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSafeStoragePath,
  generateTrackingToken,
  hashTrackingToken,
  resolveContributorLabel,
  sanitizeExternalUrl,
  validateUploadFile,
} from './security';

test('validateUploadFile rejects executable and script uploads', () => {
  const exe = validateUploadFile({ name: 'setup.exe', size: 1024, type: 'application/octet-stream' }, 'vault_pdf');
  assert.equal(exe.valid, false);

  const html = validateUploadFile({ name: 'notes.html', size: 500, type: 'text/html' }, 'vault_pdf');
  assert.equal(html.valid, false);

  const pdfOk = validateUploadFile({ name: 'os-notes.pdf', size: 2048, type: 'application/pdf' }, 'vault_pdf');
  assert.equal(pdfOk.valid, true);

  const imgOk = validateUploadFile({ name: 'calc.jpg', size: 500_000, type: 'image/jpeg' }, 'commons_image');
  assert.equal(imgOk.valid, true);
});

test('generateSafeStoragePath removes original filename and scopes by userId', () => {
  const path = generateSafeStoragePath('user-123', '../../evil payload.pdf');
  assert.ok(path.startsWith('user-123/'));
  assert.ok(path.endsWith('.pdf'));
  assert.equal(path.includes('..'), false);
});

test('tracking tokens are random and hash deterministically regardless of case', async () => {
  const t1 = generateTrackingToken('RAC');
  const t2 = generateTrackingToken('RAC');
  assert.notEqual(t1, t2);
  assert.ok(t1.startsWith('RAC-'));

  const hUpper = await hashTrackingToken(t1);
  const hLower = await hashTrackingToken(t1.toLowerCase());
  assert.equal(hUpper, hLower);
  assert.equal(hUpper.length, 64);
});

test('resolveContributorLabel enforces trusted role boundaries', () => {
  const student = resolveContributorLabel(['student'], true);
  assert.equal(student.label, 'Student Contribution');
  assert.equal(student.initialStatus, 'pending_approval');

  const verifiedFaculty = resolveContributorLabel(['faculty'], true);
  assert.equal(verifiedFaculty.label, 'Verified Faculty');
  assert.equal(verifiedFaculty.initialStatus, 'approved');

  const unverifiedFaculty = resolveContributorLabel(['faculty'], false);
  assert.equal(unverifiedFaculty.label, 'Student Contribution');
  assert.equal(unverifiedFaculty.initialStatus, 'pending_approval');

  const admin = resolveContributorLabel(['admin'], false);
  assert.equal(admin.label, 'Official Resource');
  assert.equal(admin.initialStatus, 'approved');
});

test('sanitizeExternalUrl blocks javascript: URLs', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('https://www.antiragging.in/'), 'https://www.antiragging.in/');
});
