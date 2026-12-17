import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import type { EmployeeBankRecord } from '../../src/types';

export interface FullResumeDetails {
  objective?: string;
  education?: Array<{ degree?: string; institution?: string; year?: string; score?: string }>;
  experience?: Array<{ company?: string; role?: string; start?: string; end?: string; duration?: string; bullets?: string[] }>;
  internships?: Array<{ organization?: string; role?: string; duration?: string; bullets?: string[] }>;
  skillsCategories?: Array<{ category?: string; items?: string[] }>;
  achievements?: string[];
  certifications?: string[];
  researchProjects?: string[];
  languages?: string[];
  handwrittenNotes?: string[];
  personalDetails?: { dob?: string; address?: string; maritalStatus?: string; gender?: string };
}

export async function generateExtractedResumePdf(
  record: Partial<EmployeeBankRecord> & { name: string },
  details: FullResumeDetails | undefined,
  outputPath: string
): Promise<string> {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 42,
      info: {
        Title: `${record.name} - Full Extracted Resume Profile`,
        Author: 'My Pain Clinic Global HR Portal'
      }
    });

    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    const primary = '#0F62FE';
    const ink = '#161616';
    const muted = '#525252';
    const lineCol = '#E0E0E0';

    const ensureSpace = (needed = 60) => {
      if (doc.y + needed > doc.page.height - 46) {
        doc.addPage();
      }
    };

    const drawSectionHeader = (title: string) => {
      ensureSpace(45);
      doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(11.5).fillColor(primary).text(title.toUpperCase());
      const y = doc.y + 2;
      doc.moveTo(42, y).lineTo(doc.page.width - 42, y).lineWidth(0.8).strokeColor(lineCol).stroke();
      doc.y = y + 6;
    };

    const drawBullet = (text: string) => {
      if (!text || !text.trim()) return;
      ensureSpace(22);
      doc.font('Helvetica').fontSize(9.5).fillColor(ink).text(`•  ${text.trim()}`, {
        indent: 10,
        lineGap: 2
      });
    };

    // Header Banner
    doc.rect(0, 0, doc.page.width, 84).fill('#F4F8FF');
    doc.font('Helvetica-Bold').fontSize(20).fillColor(ink).text(record.name || 'Candidate Profile', 42, 22);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(primary).text(
      `${record.position || ''}${record.department ? `  |  ${record.department}` : ''}`,
      42,
      doc.y + 2
    );

    const contactParts: string[] = [];
    if (record.phone) contactParts.push(`Phone: ${record.phone}`);
    if (record.email) contactParts.push(`Email: ${record.email}`);
    if (record.clinicBranch) contactParts.push(`City: ${record.clinicBranch}`);
    if (record.yearsOfExperience !== undefined && record.yearsOfExperience !== null) {
      contactParts.push(`Experience: ${record.yearsOfExperience} yrs`);
    }
    doc.font('Helvetica').fontSize(9).fillColor(muted).text(contactParts.join('   •   '), 42, doc.y + 4);

    doc.y = 96;

    // Personal Details
    const pd = details?.personalDetails;
    if (pd && (pd.dob || pd.address || pd.maritalStatus || pd.gender)) {
      drawSectionHeader('Personal Details');
      if (pd.dob) drawBullet(`Date of Birth: ${pd.dob}`);
      if (pd.address) drawBullet(`Address: ${pd.address}`);
      if (pd.gender) drawBullet(`Gender: ${pd.gender}`);
      if (pd.maritalStatus) drawBullet(`Marital Status: ${pd.maritalStatus}`);
    }

    // Career Objective / Summary
    const summaryText = details?.objective || record.notes;
    if (summaryText) {
      drawSectionHeader('Career Objective & Profile Summary');
      doc.font('Helvetica').fontSize(9.8).fillColor(ink).text(summaryText, { lineGap: 2.5 });
    }

    // Work Experience
    if (Array.isArray(details?.experience) && details!.experience!.length > 0) {
      drawSectionHeader('Work Experience');
      for (const job of details!.experience!) {
        ensureSpace(40);
        const dateStr = [job.start, job.end].filter(Boolean).join(' – ') || job.duration || '';
        const header = [job.company, job.role].filter(Boolean).join(' — ');
        doc.font('Helvetica-Bold').fontSize(10.5).fillColor(ink).text(header || 'Experience');
        if (dateStr) {
          doc.font('Helvetica-Oblique').fontSize(9).fillColor(muted).text(
            job.duration && !dateStr.includes(job.duration) ? `${dateStr} (${job.duration})` : dateStr
          );
        }
        if (Array.isArray(job.bullets)) {
          job.bullets.forEach(b => drawBullet(b));
        }
        doc.moveDown(0.35);
      }
    } else if (record.previousCompany) {
      drawSectionHeader('Previous Organizations');
      record.previousCompany.split(/[•;|]+/).forEach(c => drawBullet(c));
    }

    // Internships
    if (Array.isArray(details?.internships) && details!.internships!.length > 0) {
      drawSectionHeader('Internship Experience');
      for (const intern of details!.internships!) {
        ensureSpace(36);
        const header = [intern.role, intern.organization].filter(Boolean).join(' — ');
        doc.font('Helvetica-Bold').fontSize(10.2).fillColor(ink).text(header || 'Internship');
        if (intern.duration) {
          doc.font('Helvetica-Oblique').fontSize(9).fillColor(muted).text(intern.duration);
        }
        if (Array.isArray(intern.bullets)) {
          intern.bullets.forEach(b => drawBullet(b));
        }
        doc.moveDown(0.3);
      }
    }

    // Education
    if (Array.isArray(details?.education) && details!.education!.length > 0) {
      drawSectionHeader('Education');
      for (const edu of details!.education!) {
        const line = [edu.degree, edu.institution, edu.year, edu.score].filter(Boolean).join(' | ');
        drawBullet(line);
      }
    }

    // Skills & Modalities
    if (Array.isArray(details?.skillsCategories) && details!.skillsCategories!.length > 0) {
      drawSectionHeader('Clinical & Technical Skills');
      for (const cat of details!.skillsCategories!) {
        const line = cat.category
          ? `${cat.category}: ${(cat.items || []).join(', ')}`
          : (cat.items || []).join(', ');
        drawBullet(line);
      }
    } else if (Array.isArray(record.skills) && record.skills.length > 0) {
      drawSectionHeader('Skills & Specializations');
      doc.font('Helvetica').fontSize(9.5).fillColor(ink).text(record.skills.join('  •  '), { lineGap: 2.5 });
    }

    // Achievements & Awards
    if (Array.isArray(details?.achievements) && details!.achievements!.length > 0) {
      drawSectionHeader('Achievements & Awards');
      details!.achievements!.forEach(a => drawBullet(a));
    }

    // Certifications
    if (Array.isArray(details?.certifications) && details!.certifications!.length > 0) {
      drawSectionHeader('Certifications & Conferences');
      details!.certifications!.forEach(c => drawBullet(c));
    }

    // Research & Projects
    if (Array.isArray(details?.researchProjects) && details!.researchProjects!.length > 0) {
      drawSectionHeader('Research & Projects');
      details!.researchProjects!.forEach(r => drawBullet(r));
    }

    // Languages
    if (Array.isArray(details?.languages) && details!.languages!.length > 0) {
      drawSectionHeader('Languages');
      doc.font('Helvetica').fontSize(9.5).fillColor(ink).text(details!.languages!.join('  •  '));
    }

    // Handwritten Notes (if any on physical resumes)
    if (Array.isArray(details?.handwrittenNotes) && details!.handwrittenNotes!.length > 0) {
      drawSectionHeader('Handwritten Resume / HR Notes');
      details!.handwrittenNotes!.forEach(n => drawBullet(n));
    }

    // Footer
    doc.moveDown(1);
    doc.font('Helvetica').fontSize(8).fillColor(muted).text(
      `Generated by My Pain Clinic Global HR Portal  •  Record ID: ${record.id || 'N/A'}`,
      { align: 'center' }
    );

    doc.end();
    stream.on('finish', () => resolve(outputPath));
    stream.on('error', reject);
  });
}
