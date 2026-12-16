import type { AcademicResource } from '../types/domain';

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates a valid, self-contained single-page PDF document for competition
 * demonstration fixtures so PDF preview and download work offline without
 * external file dependencies.
 */
export function buildDemoResourcePdfBlob(resource: AcademicResource): Blob {
  const lines = [
    'RAC ALLY - ACADEMIC RESOURCES',
    'Authorized Academic Reference Document',
    '----------------------------------------------------------------',
    `Title: ${resource.title}`,
    `Department: ${resource.departmentName}`,
    `Academic Year: ${resource.academicYear} | ${resource.semester}`,
    `Subject: ${resource.subject}`,
    `Resource Type: ${resource.resourceType}`,
    `Contributor: ${resource.contributorName} (${resource.contributorLabel})`,
    `Status: ${resource.status}`,
    '----------------------------------------------------------------',
    'Description:',
    resource.description || 'Authorized academic reference document.',
    '',
    'Institutional Note: Verified documents are served through the',
    'college institutional document repository.',
  ];

  const textOps = lines
    .map((line, i) => {
      const size = i === 0 ? 14 : i === 1 ? 10 : 10;
      const y = 740 - i * 22;
      return `BT /F1 ${size} Tf 56 ${y} Td (${escapePdfText(line)}) Tj ET`;
    })
    .join('\n');

  const contentStream = `${textOps}\n`;
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}
