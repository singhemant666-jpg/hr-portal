import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { EmployeeBankRecord } from '../../src/types';
import { parseResumeWithTrainedAI, parseResumeTextWithTrainedAI, parseMultipleResumePagesWithTrainedAI, inferDepartmentFromRole } from '../utils/aiResumeProfileParser';
import { isImageFile, mergeImagePagesIntoSingleResume } from '../utils/mergeResumePages';
import { findDuplicateEmployeeBankRecord } from '../utils/employeeDuplicateCheck';
import { recordResumeCorrections, getAILearningStats, selfAuditAndAutoFix } from '../utils/aiLearningMemory';
import { extractTextFromBuffer } from '../utils/resumeExtractor';
import { generateExtractedResumePdf } from '../utils/resumePdfGenerator';

const router = express.Router();

const uploadDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const bulkStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `eb-${Date.now()}-${Math.floor(Math.random() * 10000)}${ext}`);
  }
});

const bulkResumeUpload = multer({
  storage: bulkStorage,
  limits: { fileSize: 15 * 1024 * 1024 }
});

// GET /api/employee-bank
router.get('/', authenticate, (req, res) => {
  let records = db.employeeBank;

  const {
    search,
    department,
    position,
    rehireEligible,
    recordType,
    minExp,
    maxExp,
    hasResume,
    minRating,
    branch
  } = req.query as Record<string, string>;

  if (search) {
    const q = search.toLowerCase();
    records = records.filter(r => 
      r.name.toLowerCase().includes(q) ||
      r.position.toLowerCase().includes(q) ||
      (r.phone && r.phone.toLowerCase().includes(q)) ||
      (r.email && r.email.toLowerCase().includes(q)) ||
      (r.previousCompany && r.previousCompany.toLowerCase().includes(q)) ||
      (r.clinicBranch && r.clinicBranch.toLowerCase().includes(q)) ||
      (r.skills && r.skills.some(s => s.toLowerCase().includes(q))) ||
      (r.notes && r.notes.toLowerCase().includes(q))
    );
  }

  if (department && department !== 'All') {
    records = records.filter(r => r.department === department);
  }

  if (position && position !== 'All') {
    records = records.filter(r => r.position.toLowerCase() === position.toLowerCase());
  }

  if (rehireEligible && rehireEligible !== 'All') {
    records = records.filter(r => r.rehireEligible === rehireEligible);
  }

  if (recordType && recordType !== 'All') {
    records = records.filter(r => r.recordType === recordType);
  }

  if (minExp !== undefined && minExp !== '' && !isNaN(Number(minExp))) {
    records = records.filter(r => (r.yearsOfExperience || 0) >= Number(minExp));
  }

  if (maxExp !== undefined && maxExp !== '' && !isNaN(Number(maxExp))) {
    records = records.filter(r => (r.yearsOfExperience || 0) <= Number(maxExp));
  }

  if (hasResume === 'yes') {
    records = records.filter(r => Boolean(r.resumeUrl || r.resumeFileName));
  } else if (hasResume === 'no') {
    records = records.filter(r => !r.resumeUrl && !r.resumeFileName);
  }

  if (minRating && !isNaN(Number(minRating)) && Number(minRating) > 0) {
    records = records.filter(r => (r.performanceRating || 0) >= Number(minRating));
  }

  if (branch && branch !== 'All') {
    records = records.filter(r => (r.clinicBranch || '').toLowerCase().includes(branch.toLowerCase()));
  }

  res.json(records);
});

// GET /api/employee-bank/ai-memory - Inspect self-learned AI resume rules & HR correction lessons
router.get('/ai-memory', authenticate, (_req, res) => {
  res.json(getAILearningStats());
});

// POST /api/employee-bank/ai-self-train - Automatically audit all records, fix mistakes, re-parse corrupted Word/PDF cards, and train AI memory
router.post('/ai-self-train', authenticate, async (_req, res) => {
  let updatedRecords = 0;
  let totalAutoFixes = 0;
  const fixedDetails: Array<{ id: string; name: string; fixes: Array<{ field: string; from: string; to: string }> }> = [];

  for (const rec of db.employeeBank) {
    // 1. Auto-heal records whose previous parse had binary corruption, raw-text summary dump, or section-heading name
    const hasCorruptOrBadName =
      /\uFFFD/.test(rec.name || '') ||
      /\uFFFD/.test(rec.notes || '') ||
      /^(?:resume\s+)?name\s*[:\-]/i.test((rec.notes || '').trim()) ||
      /^(?:personal\s+information|personal\s+details|professional\s+summary|curriculum\s+vitae|resume|objective|declaration)\b/i.test((rec.name || '').trim());

    if (hasCorruptOrBadName && rec.resumeUrl) {
      const origPath = path.join(uploadDir, path.basename(rec.resumeUrl));
      if (fs.existsSync(origPath)) {
        try {
          const { extracted } = await parseResumeWithTrainedAI(fs.readFileSync(origPath), path.basename(origPath));
          if (extracted.name && !/\uFFFD/.test(extracted.name)) {
            const patch: Partial<EmployeeBankRecord> = {
              name: extracted.name,
              phone: extracted.phone || rec.phone,
              email: extracted.email || rec.email,
              position: extracted.positionApplied || rec.position,
              department: extracted.department || rec.department,
              clinicBranch: extracted.city || rec.clinicBranch,
              yearsOfExperience: extracted.experienceYears !== '' ? Number(extracted.experienceYears) : rec.yearsOfExperience,
              previousCompany: extracted.employer || rec.previousCompany,
              skills: extracted.skills.length > 0 ? extracted.skills : rec.skills,
              notes: extracted.notes || rec.notes
            };
            db.updateEmployeeBankRecord(rec.id, patch);
            const pdfFile = `eb-extracted-${rec.id.replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`;
            await generateExtractedResumePdf({ ...rec, ...patch, name: extracted.name }, extracted.fullDetails, path.join(uploadDir, pdfFile));
            updatedRecords++;
            totalAutoFixes++;
            fixedDetails.push({
              id: rec.id,
              name: extracted.name,
              fixes: [{ field: 'full-reparse', from: rec.name, to: extracted.name }]
            });
            continue;
          }
        } catch (reparseErr: any) {
          console.warn(`[AI Self-Train Re-Parse] Failed for ${rec.id}:`, reparseErr?.message);
        }
      }
    }

    const { fixed, autoFixes } = selfAuditAndAutoFix(
      {
        name: rec.name,
        email: rec.email,
        phone: rec.phone,
        position: rec.position,
        department: rec.department,
        previousCompany: rec.previousCompany || '',
        yearsOfExperience: rec.yearsOfExperience ?? 0,
        notes: rec.notes
      },
      inferDepartmentFromRole
    );

    if (autoFixes.length > 0) {
      db.updateEmployeeBankRecord(rec.id, {
        name: fixed.name,
        email: fixed.email,
        department: fixed.department,
        previousCompany: fixed.previousCompany || undefined
      });
      updatedRecords++;
      totalAutoFixes += autoFixes.length;
      fixedDetails.push({ id: rec.id, name: rec.name, fixes: autoFixes });
    }
  }

  res.json({
    success: true,
    scanned: db.employeeBank.length,
    updatedRecords,
    totalAutoFixes,
    fixedDetails: fixedDetails.slice(0, 30),
    learningStats: getAILearningStats()
  });
});

// GET /api/employee-bank/:id/extracted-pdf - Full structured A4 PDF containing EVERY point from the resume
router.get('/:id/extracted-pdf', async (req, res) => {
  try {
    const id = req.params.id as string;
    const item = db.employeeBank.find(r => r.id === id);
    if (!item) return res.status(404).json({ error: 'Record not found in employee bank' });

    const safeFileName = `eb-extracted-${id.replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`;
    const pdfPath = path.join(uploadDir, safeFileName);
    const forceRefresh = req.query.refresh === '1';

    if (!fs.existsSync(pdfPath) || forceRefresh) {
      let fullDetails: any = undefined;
      if (item.resumeUrl) {
        const origFile = path.join(uploadDir, path.basename(item.resumeUrl));
        if (fs.existsSync(origFile)) {
          try {
            const { extracted } = await parseResumeWithTrainedAI(fs.readFileSync(origFile), path.basename(origFile));
            fullDetails = extracted.fullDetails;
            // Self-heal previousCompany if AI extracted cleaner up-to-3 companies
            if (extracted.employer && extracted.employer !== item.previousCompany) {
              db.updateEmployeeBankRecord(item.id, { previousCompany: extracted.employer });
            }
          } catch (parseErr: any) {
            console.warn(`[Extracted PDF] Full re-parse notice for ${id}:`, parseErr?.message);
          }
        }
      }
      await generateExtractedResumePdf(item, fullDetails, pdfPath);
    }

    const downloadName = `${(item.name || id).replace(/[^a-zA-Z0-9_-]+/g, '_')}_Full_Profile.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
    return res.sendFile(pdfPath);
  } catch (err: any) {
    console.error('[Extracted PDF] Error:', err);
    return res.status(500).json({ error: err?.message || 'Failed to generate extracted profile PDF' });
  }
});

// GET /api/employee-bank/:id
router.get('/:id', authenticate, (req, res) => {
  const item = db.employeeBank.find(r => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Record not found in employee bank' });
  res.json(item);
});

// POST /api/employee-bank
router.post('/', authenticate, (req: AuthRequest, res) => {
  const body = req.body;
  if (!body.name || !body.position) {
    return res.status(400).json({ error: 'Name and Position are required fields' });
  }

  const now = new Date().toISOString();
  const id = body.id || `EB-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

  const newRecord: EmployeeBankRecord = {
    id,
    employeeId: body.employeeId || undefined,
    name: body.name.trim(),
    phone: body.phone?.trim() || '',
    email: body.email?.trim() || '',
    position: body.position.trim(),
    department: body.department || 'Physiotherapy & Rehabilitation',
    clinicBranch: body.clinicBranch || 'MPC Bandra Clinic, Mumbai',
    recordType: body.recordType || 'Old Employee',
    dateOfJoining: body.dateOfJoining || undefined,
    lastWorkingDay: body.lastWorkingDay || undefined,
    yearsOfExperience: Number(body.yearsOfExperience) || 0,
    lastDrawnSalary: body.lastDrawnSalary || undefined,
    reasonForLeaving: body.reasonForLeaving || undefined,
    previousCompany: body.previousCompany || undefined,
    performanceRating: Number(body.performanceRating) || 4,
    rehireEligible: body.rehireEligible || 'Eligible',
    skills: Array.isArray(body.skills) ? body.skills : (body.skills ? String(body.skills).split(',').map((s: string) => s.trim()) : [body.position]),
    notes: body.notes || undefined,
    resumeFileName: body.resumeFileName || undefined,
    resumeUrl: body.resumeUrl || undefined,
    resumeFileSize: body.resumeFileSize || undefined,
    lastContactedDate: undefined,
    contactCount: 0,
    createdAt: now,
    updatedAt: now
  };

  const duplicate = findDuplicateEmployeeBankRecord(newRecord, db.employeeBank);
  if (duplicate) {
    return res.status(409).json({
      error: `Duplicate employee skipped: "${newRecord.name}" already exists in the Employee Data Bank (ID: ${duplicate.existing.id}, matched by ${duplicate.reason}).`,
      duplicateId: duplicate.existing.id,
      reason: duplicate.reason
    });
  }

  db.addEmployeeBankRecord(newRecord);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'EMPLOYEE_BANK_RECORD_CREATED',
    target: `${newRecord.id} (${newRecord.name})`,
    details: `Added ${newRecord.name} (${newRecord.position}) to Old Employee Data Bank. Rehire Status: ${newRecord.rehireEligible}.`
  });

  res.status(201).json(newRecord);
});

// PUT /api/employee-bank/:id
router.put('/:id', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const updates = req.body;

  const existingBefore = db.employeeBank.find(e => e.id === id);
  const beforeSnapshot = existingBefore ? { ...existingBefore } : null;

  const updated = db.updateEmployeeBankRecord(id, updates);
  if (!updated) return res.status(404).json({ error: 'Record not found in employee bank' });

  // Self-learning loop: automatically learn from HR edits so the AI stops repeating mistakes
  let learnedCount = 0;
  if (beforeSnapshot) {
    learnedCount = recordResumeCorrections(beforeSnapshot, updated);
  }

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'EMPLOYEE_BANK_RECORD_UPDATED',
    target: `${updated.id} (${updated.name})`,
    details: `Updated talent bank record for ${updated.name}. Position: ${updated.position}. Rehire: ${updated.rehireEligible}.${learnedCount > 0 ? ` AI learned ${learnedCount} correction(s).` : ''}`
  });

  res.json(updated);
});

// DELETE /api/employee-bank/:id
router.delete('/:id', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const existing = db.employeeBank.find(e => e.id === id);
  if (!existing) return res.status(404).json({ error: 'Record not found' });

  db.deleteEmployeeBankRecord(id);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'EMPLOYEE_BANK_RECORD_DELETED',
    target: `${id} (${existing.name})`,
    details: `Deleted record of ${existing.name} from Old Employee Data Bank.`
  });

  res.json({ success: true });
});

// POST /api/employee-bank/:id/reach-out
router.post('/:id/reach-out', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const { channel, messageNote } = req.body;
  if (!channel) return res.status(400).json({ error: 'Channel (whatsapp/email/phone) is required' });

  const updated = db.recordReachOut(id, channel, messageNote);
  if (!updated) return res.status(404).json({ error: 'Record not found' });

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'TALENT_BANK_REACH_OUT',
    target: `${updated.id} (${updated.name})`,
    details: `Contacted candidate via ${channel.toUpperCase()}. Times contacted: ${updated.contactCount}.`
  });

  res.json(updated);
});

// POST /api/employee-bank/sync-resignation/:resignationId
router.post('/sync-resignation/:resignationId', authenticate, (req: AuthRequest, res) => {
  const resId = req.params.resignationId as string;
  const reg = db.resignations.find(r => r.id === resId);
  if (!reg) return res.status(404).json({ error: 'Resignation record not found' });

  // Check if already in bank
  const existing = db.employeeBank.find(e => e.employeeId === reg.candidateId || (e.name === reg.employeeName && e.email === reg.employeeEmail));
  if (existing) {
    return res.json({ message: 'Employee already exists in Talent Bank', record: existing });
  }

  const now = new Date().toISOString();
  const id = `EB-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

  // Calculate approximate years of experience from joining date
  let yrs = 2;
  if (reg.dateOfJoining) {
    const diffMs = Date.now() - new Date(reg.dateOfJoining).getTime();
    yrs = Math.max(0.5, Math.round((diffMs / (1000 * 60 * 60 * 24 * 365.25)) * 10) / 10);
  }

  const record: EmployeeBankRecord = {
    id,
    employeeId: reg.candidateId,
    name: reg.employeeName,
    phone: reg.employeePhone,
    email: reg.employeeEmail,
    position: reg.position,
    department: reg.department,
    clinicBranch: reg.clinicBranch,
    recordType: 'Ex-Employee',
    dateOfJoining: reg.dateOfJoining,
    lastWorkingDay: reg.approvedLastWorkingDay || reg.requestedLastWorkingDay,
    yearsOfExperience: yrs,
    reasonForLeaving: `${reg.reasonCategory}: ${reg.detailedReason}`,
    performanceRating: 5,
    rehireEligible: 'Eligible',
    skills: [reg.position, 'Patient Care', 'Clinical Procedures', 'Bandra Clinic Protocol'],
    notes: `Archived from Exit Clearance (${reg.id}). Handover completed to ${reg.designatedHandoverPerson}.`,
    contactCount: 0,
    createdAt: now,
    updatedAt: now
  };

  db.addEmployeeBankRecord(record);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'RESIGNATION_ARCHIVED_TO_EMPLOYEE_BANK',
    target: `${record.id} (${record.name})`,
    details: `Synced resignation ${reg.id} of ${record.name} into Employee Bank for future talent reach-out.`
  });

  res.status(201).json(record);
});

// POST /api/employee-bank/bulk-import - Import up to 5,000 employee profiles at once from CSV/JSON
router.post('/bulk-import', authenticate, async (req: AuthRequest, res) => {
  try {
    const rows = Array.isArray(req.body?.records) ? req.body.records : [];
    if (rows.length === 0) {
      return res.status(400).json({ error: 'No records provided for bulk import' });
    }
    if (rows.length > 5000) {
      return res.status(400).json({ error: 'Maximum 5,000 records per bulk import batch' });
    }

    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const prepared: EmployeeBankRecord[] = [];
    const skippedDuplicates: Array<{ name: string; matchedId: string; reason: string }> = [];
    const checkPool: EmployeeBankRecord[] = [...db.employeeBank];

    rows.forEach((row: any, idx: number) => {
      const name = String(row.name || '').trim();
      const position = String(row.position || row.role || 'Treating Physiotherapist').trim();
      if (!name) return;

      const exp = Number(row.yearsOfExperience ?? row.experience ?? 0);
      const rating = Number(row.performanceRating ?? row.rating ?? 4);
      const skillsArr = Array.isArray(row.skills)
        ? row.skills.map((s: any) => String(s).trim()).filter(Boolean)
        : String(row.skills || position).split(/[;,|]/).map(s => s.trim()).filter(Boolean);

      const summaryNote = String(row.notes || row.summary || '').trim() ||
        `${position} with ${isNaN(exp) ? 0 : exp} yrs experience${row.previousCompany ? ` (previously at ${row.previousCompany})` : ''}. Skills: ${skillsArr.slice(0, 4).join(', ')}.`;

      const candidateRecord: EmployeeBankRecord = {
        id: `EB-${year}-${String(Date.now()).slice(-4)}${String(idx).padStart(3, '0')}`,
        employeeId: row.employeeId || undefined,
        name,
        phone: String(row.phone || '').trim(),
        email: String(row.email || '').trim(),
        position,
        department: String(row.department || 'Physiotherapy & Rehabilitation').trim(),
        clinicBranch: String(row.clinicBranch || row.city || 'MPC Bandra Clinic, Mumbai').trim(),
        recordType: row.recordType || 'External Database',
        dateOfJoining: row.dateOfJoining || undefined,
        lastWorkingDay: row.lastWorkingDay || undefined,
        yearsOfExperience: isNaN(exp) ? 0 : exp,
        lastDrawnSalary: row.lastDrawnSalary ? String(row.lastDrawnSalary).trim() : undefined,
        reasonForLeaving: row.reasonForLeaving ? String(row.reasonForLeaving).trim() : undefined,
        previousCompany: row.previousCompany ? String(row.previousCompany).trim() : undefined,
        performanceRating: isNaN(rating) ? 4 : Math.min(5, Math.max(1, Math.round(rating))),
        rehireEligible: (['Eligible', 'Recommended', 'Under Review', 'Do Not Rehire'].includes(row.rehireEligible) ? row.rehireEligible : 'Eligible') as any,
        skills: skillsArr.length > 0 ? skillsArr : [position],
        notes: summaryNote,
        resumeFileName: row.resumeFileName || undefined,
        resumeUrl: row.resumeUrl || undefined,
        resumeFileSize: row.resumeFileSize || undefined,
        lastContactedDate: undefined,
        contactCount: 0,
        createdAt: now,
        updatedAt: now
      };

      const dup = findDuplicateEmployeeBankRecord(candidateRecord, checkPool);
      if (dup) {
        skippedDuplicates.push({ name: candidateRecord.name, matchedId: dup.existing.id, reason: dup.reason });
        return;
      }

      prepared.push(candidateRecord);
      checkPool.push(candidateRecord);
    });

    await db.addEmployeeBankRecordsBulk(prepared);

    db.logAudit({
      userId: req.user?.id || 'USR-CURRENT',
      userName: req.user?.name || 'HR Manager',
      role: req.user?.role || 'hr_manager',
      action: 'EMPLOYEE_BANK_BULK_IMPORT',
      target: `${prepared.length} profiles`,
      details: `Bulk imported ${prepared.length} employee profiles into Employee Data Bank (skipped ${skippedDuplicates.length} duplicates).`
    });

    res.status(201).json({
      success: true,
      importedCount: prepared.length,
      skippedCount: skippedDuplicates.length,
      skippedDuplicates,
      records: prepared
    });
  } catch (err: any) {
    console.error('[Employee Bank Bulk Import] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to bulk import employee records' });
  }
});

// POST /api/employee-bank/bulk-upload-resumes - Upload multiple PDF/DOCX resumes & auto-extract profiles + short summaries
router.post('/bulk-upload-resumes', authenticate, bulkResumeUpload.array('resumes', 50), async (req: AuthRequest, res) => {
  try {
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'Please upload at least one resume file (PDF, DOCX, TXT)' });
    }

    const defaultRecordType = (req.body?.recordType as EmployeeBankRecord['recordType']) || 'External Database';
    const now = new Date().toISOString();
    const year = new Date().getFullYear();

    const preSkippedDuplicates: Array<{ name: string; fileName?: string; matchedId: string; reason: string }> = [];
    const checkPoolPre: EmployeeBankRecord[] = [...db.employeeBank];

    // Zero-cost pre-LLM duplicate check: skip identical files or matching phone/email BEFORE spending LLM tokens!
    const filesToParse: Express.Multer.File[] = [];
    for (const file of files) {
      const fileSize = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      const exactFileMatch = checkPoolPre.find(
        r => r.resumeFileName && r.resumeFileName === file.originalname && r.resumeFileSize === fileSize
      );
      if (exactFileMatch) {
        preSkippedDuplicates.push({
          name: exactFileMatch.name,
          fileName: file.originalname,
          matchedId: exactFileMatch.id,
          reason: `exact file (${file.originalname})`
        });
        try { fs.unlinkSync(file.path); } catch { /* ignore */ }
        continue;
      }

      // For digital text documents (.doc, .docx, .txt, text-based .pdf), check phone/email locally with zero LLM cost
      const ext = path.extname(file.originalname).toLowerCase();
      if (ext === '.doc' || ext === '.docx' || ext === '.txt' || ext === '.pdf') {
        try {
          let localText = '';
          const buf = fs.readFileSync(file.path);
          if (ext === '.pdf') {
            // Fast digital-only text check (skip OCR here so pure image PDFs still go straight to Vision)
            const mod = require('pdf-parse');
            if (mod && typeof mod.PDFParse === 'function') {
              const inst = new mod.PDFParse({ data: buf });
              try {
                const r = await inst.getText();
                localText = (r?.text || '').replace(/--\s*\d+\s*of\s*\d+\s*--/gi, '').trim();
              } finally {
                if (typeof inst.destroy === 'function') await inst.destroy().catch(() => {});
              }
            }
          } else {
            const doc = await extractTextFromBuffer(buf, file.originalname);
            localText = (doc?.text || '').trim();
          }

          if (localText.length >= 40) {
            const emailM = localText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
            const phoneM = localText.match(/(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}/);
            const preDup = findDuplicateEmployeeBankRecord(
              {
                email: emailM ? emailM[0].trim() : '',
                phone: phoneM ? phoneM[0].trim() : ''
              },
              checkPoolPre
            );
            if (preDup) {
              preSkippedDuplicates.push({
                name: preDup.existing.name,
                fileName: file.originalname,
                matchedId: preDup.existing.id,
                reason: `pre-scan ${preDup.reason} (LLM skipped)`
              });
              try { fs.unlinkSync(file.path); } catch { /* ignore */ }
              continue;
            }
          }
        } catch {
          // If quick pre-scan fails, continue normally to AI extraction
        }
      }

      filesToParse.push(file);
    }

    const extractOne = async (file: Express.Multer.File, idx: number): Promise<{ record: EmployeeBankRecord; rawText: string }> => {
      const fileUrl = `/uploads/${file.filename}`;
      const fileSize = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      const fallbackName = file.originalname.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();

      const { rawText, extracted } = await parseResumeWithTrainedAI(fs.readFileSync(file.path), file.originalname);

      return {
        rawText,
        record: {
          id: `EB-${year}-${String(Date.now()).slice(-4)}${String(idx).padStart(2, '0')}`,
          name: extracted.name || fallbackName,
          phone: extracted.phone || '',
          email: extracted.email || '',
          position: extracted.positionApplied || 'Treating Physiotherapist',
          department: extracted.department || 'Physiotherapy & Rehabilitation',
          clinicBranch: extracted.city || 'Mumbai',
          recordType: defaultRecordType,
          yearsOfExperience: Number(extracted.experienceYears) || 0,
          lastDrawnSalary: extracted.currentSalary ? String(extracted.currentSalary) : undefined,
          previousCompany: extracted.employer || undefined,
          performanceRating: 4,
          rehireEligible: 'Eligible',
          skills: extracted.skills.length > 0 ? extracted.skills : [extracted.positionApplied || 'Clinical Care'],
          notes: extracted.notes,
          resumeFileName: file.originalname,
          resumeUrl: fileUrl,
          resumeFileSize: fileSize,
          contactCount: 0,
          createdAt: now,
          updatedAt: now
        }
      };
    };

    // Process in small concurrent batches so rate limits & CPU stay happy
    const extractedItems: { record: EmployeeBankRecord; rawText: string }[] = [];
    const concurrency = 4;
    for (let i = 0; i < filesToParse.length; i += concurrency) {
      const batch = filesToParse.slice(i, i + concurrency);
      const batchOut = await Promise.all(batch.map((f, bIdx) => extractOne(f, i + bIdx)));
      extractedItems.push(...batchOut);
    }

    // Smart multi-page merge: if two files in the same batch have the exact same normalized name
    // and at least one lacks phone/email (typical of Page 1 + Page 2 of one resume), combine them!
    const groupedByName = new Map<string, { record: EmployeeBankRecord; rawText: string }[]>();
    for (const item of extractedItems) {
      const normName = item.record.name.toLowerCase().replace(/\s+/g, ' ').trim();
      if (!groupedByName.has(normName)) groupedByName.set(normName, []);
      groupedByName.get(normName)!.push(item);
    }

    const results: EmployeeBankRecord[] = [];
    for (const [, group] of groupedByName.entries()) {
      if (group.length > 1 && group.some(g => !g.record.phone || !g.record.email)) {
        const combinedText = group.map((g, i) => `--- Page ${i + 1} ---\n${g.rawText}`).join('\n\n');
        const primary = group.find(g => g.record.phone || g.record.email) || group[0];
        const { extracted } = await parseResumeTextWithTrainedAI(combinedText, primary.record.resumeFileName || 'multi-page-resume');
        results.push({
          ...primary.record,
          name: extracted.name || primary.record.name,
          phone: extracted.phone || primary.record.phone,
          email: extracted.email || primary.record.email,
          position: extracted.positionApplied || primary.record.position,
          department: extracted.department || primary.record.department,
          clinicBranch: extracted.city || primary.record.clinicBranch,
          yearsOfExperience: Number(extracted.experienceYears) || primary.record.yearsOfExperience,
          lastDrawnSalary: extracted.currentSalary ? String(extracted.currentSalary) : primary.record.lastDrawnSalary,
          previousCompany: extracted.employer || primary.record.previousCompany,
          skills: extracted.skills.length > 0 ? extracted.skills : primary.record.skills,
          notes: extracted.notes || primary.record.notes
        });
      } else {
        results.push(...group.map(g => g.record));
      }
    }

    // Filter out duplicates matching existing DB records or earlier files in the same batch
    const uniqueResults: EmployeeBankRecord[] = [];
    const skippedDuplicates: Array<{ name: string; fileName?: string; matchedId: string; reason: string }> = [...preSkippedDuplicates];
    const checkPool: EmployeeBankRecord[] = [...db.employeeBank];

    for (const candidateRec of results) {
      const dup = findDuplicateEmployeeBankRecord(candidateRec, checkPool);
      if (dup) {
        skippedDuplicates.push({
          name: candidateRec.name,
          fileName: candidateRec.resumeFileName,
          matchedId: dup.existing.id,
          reason: dup.reason
        });
        continue;
      }
      uniqueResults.push(candidateRec);
      checkPool.push(candidateRec);
    }

    await db.addEmployeeBankRecordsBulk(uniqueResults);

    db.logAudit({
      userId: req.user?.id || 'USR-CURRENT',
      userName: req.user?.name || 'HR Manager',
      role: req.user?.role || 'hr_manager',
      action: 'EMPLOYEE_BANK_BULK_RESUMES',
      target: `${uniqueResults.length} resumes`,
      details: `Uploaded & AI-extracted ${uniqueResults.length} employee resumes into Talent Bank (skipped ${skippedDuplicates.length} duplicates).`
    });

    res.status(201).json({
      success: true,
      importedCount: uniqueResults.length,
      skippedCount: skippedDuplicates.length,
      skippedDuplicates,
      records: uniqueResults
    });
  } catch (err: any) {
    console.error('[Employee Bank Bulk Upload Resumes] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to process bulk resumes' });
  }
});

// POST /api/employee-bank/upload-multipage-resume - Combine multiple page photos (Page 1, Page 2...) into 1 employee profile
router.post('/upload-multipage-resume', authenticate, bulkResumeUpload.array('resumes', 15), async (req: AuthRequest, res) => {
  try {
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'Please upload at least one page of the resume' });
    }

    const defaultRecordType = (req.body?.recordType as EmployeeBankRecord['recordType']) || 'External Database';
    const pages: Array<{ buffer: Buffer; filename: string }> = [];
    let totalBytes = 0;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      totalBytes += f.size;
      pages.push({ buffer: fs.readFileSync(f.path), filename: f.originalname });
    }

    const primaryFile = files[0];
    const { engine, extracted } = await parseMultipleResumePagesWithTrainedAI(pages);

    // Block duplicate multi-page resume before stitching/saving
    const multiDup = findDuplicateEmployeeBankRecord(
      {
        name: extracted.name,
        phone: extracted.phone,
        email: extracted.email,
        position: extracted.positionApplied,
        previousCompany: extracted.employer
      },
      db.employeeBank
    );
    if (multiDup) {
      for (const f of files) {
        try { fs.unlinkSync(f.path); } catch { /* ignore */ }
      }
      return res.status(409).json({
        error: `Duplicate resume skipped: "${extracted.name || primaryFile.originalname}" already exists in the Employee Data Bank (ID: ${multiDup.existing.id}, matched by ${multiDup.reason}).`,
        duplicateId: multiDup.existing.id,
        reason: multiDup.reason
      });
    }

    // If multiple page photos were uploaded, stitch them into ONE single file so View / Download shows ALL pages
    let finalResumeUrl = `/uploads/${primaryFile.filename}`;
    let finalResumeSize = `${(totalBytes / (1024 * 1024)).toFixed(2)} MB`;
    if (files.length > 1 && files.every(f => isImageFile(f.originalname))) {
      try {
        const mergedFilename = `eb-merged-${Date.now()}-${Math.floor(Math.random() * 10000)}.jpg`;
        const mergedPath = path.join(path.dirname(primaryFile.path), mergedFilename);
        await mergeImagePagesIntoSingleResume(files.map(f => f.path), mergedPath);
        const mergedStats = fs.statSync(mergedPath);
        finalResumeUrl = `/uploads/${mergedFilename}`;
        finalResumeSize = `${(mergedStats.size / (1024 * 1024)).toFixed(2)} MB`;
      } catch (mergeErr: any) {
        console.warn('[Multi-Page Resume Merge] Failed to stitch pages, keeping first page:', mergeErr?.message);
      }
    }

    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const fallbackName = primaryFile.originalname.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();

    const record: EmployeeBankRecord = {
      id: `EB-${year}-${String(Date.now()).slice(-4)}00`,
      name: extracted.name || fallbackName,
      phone: extracted.phone || '',
      email: extracted.email || '',
      position: extracted.positionApplied || 'Treating Physiotherapist',
      department: extracted.department || 'Physiotherapy & Rehabilitation',
      clinicBranch: extracted.city || 'Mumbai',
      recordType: defaultRecordType,
      yearsOfExperience: Number(extracted.experienceYears) || 0,
      lastDrawnSalary: extracted.currentSalary ? String(extracted.currentSalary) : undefined,
      previousCompany: extracted.employer || undefined,
      performanceRating: 4,
      rehireEligible: 'Eligible',
      skills: extracted.skills.length > 0 ? extracted.skills : [extracted.positionApplied || 'Clinical Care'],
      notes: extracted.notes,
      resumeFileName: `${files.length} pages (${primaryFile.originalname})`,
      resumeUrl: finalResumeUrl,
      resumeFileSize: finalResumeSize,
      contactCount: 0,
      createdAt: now,
      updatedAt: now
    };

    db.addEmployeeBankRecord(record);

    // Pre-generate full extracted A4 PDF containing every detail from the resume
    try {
      const pdfFile = `eb-extracted-${record.id.replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`;
      await generateExtractedResumePdf(record, extracted.fullDetails, path.join(uploadDir, pdfFile));
    } catch (pdfErr: any) {
      console.warn('[Multi-Page Extracted PDF] Notice:', pdfErr?.message);
    }

    db.logAudit({
      userId: req.user?.id || 'USR-CURRENT',
      userName: req.user?.name || 'HR Manager',
      role: req.user?.role || 'hr_manager',
      action: 'EMPLOYEE_BANK_MULTIPAGE_RESUME',
      target: `${record.id} (${record.name})`,
      details: `Combined ${files.length} resume pages into 1 employee profile via ${engine}.`
    });

    res.status(201).json({
      success: true,
      pagesCount: files.length,
      engine,
      record
    });
  } catch (err: any) {
    console.error('[Employee Bank Multi-Page Resume] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to process multi-page resume' });
  }
});

// POST /api/employee-bank/ai-match - Find best employees for a target position + generate short profile summaries
router.post('/ai-match', authenticate, async (req: AuthRequest, res) => {
  try {
    const { targetPosition = '', query = '', candidateIds } = req.body || {};

    let pool = [...db.employeeBank];
    if (Array.isArray(candidateIds) && candidateIds.length > 0) {
      const idSet = new Set(candidateIds);
      pool = pool.filter(r => idSet.has(r.id));
    }

    if (pool.length === 0) {
      return res.json({
        success: true,
        engine: 'MPC Talent Match Engine',
        summary: 'No employee records available to match.',
        matches: []
      });
    }

    // Strictly filter by target role family so unrelated departments (e.g. Front Desk, Sales, IT) NEVER appear for clinical roles
    const posLower = String(targetPosition || '').trim().toLowerCase();
    const queryTerms = String(query || '').toLowerCase().split(/[\s,]+/).filter(t => t.length > 2);

    const matchesTargetRoleFamily = (r: EmployeeBankRecord): boolean => {
      if (!posLower || posLower === 'all' || posLower === 'any suitable open role') return true;
      const roleStr = `${r.position || ''} ${r.department || ''}`.toLowerCase();

      if (/consulting\s*doctor|clinical\s*director|medical\s*director|physician|mbbs|\bmd\b|physio|physical\s*therap|rehab/.test(posLower)) {
        return /physio|physical\s*therap|doctor|physician|clinical\s*director|medical\s*director|rehab|clinical\s*medicine/.test(roleStr);
      }
      if (/pilates|wellness/.test(posLower)) {
        return /pilates|wellness|physio|rehab/.test(roleStr);
      }
      if (/front\s*desk|reception|patient\s*relations|coordinator|reservation|hospitality|customer\s*care/.test(posLower)) {
        return /front\s*desk|reception|patient\s*relations|coordinator|reservation|hospitality|customer\s*care|hostess|guest/.test(roleStr);
      }
      if (/sales|business\s*dev|tele\s*caller|telecaller/.test(posLower)) {
        return /sales|business\s*dev|tele\s*caller|telecaller|client\s*servicing|marketing/.test(roleStr);
      }
      if (/marketing/.test(posLower)) {
        return /marketing|sales|business\s*dev|digital|brand|social/.test(roleStr);
      }
      if (/account|finance|billing|tally/.test(posLower)) {
        return /account|finance|billing|tally|gst|audit/.test(roleStr);
      }
      if (/developer|software|engineer|\bit\b|\.net|full\s*stack|flutter|react|node/.test(posLower)) {
        return /developer|software|engineer|\bit\b|\.net|full\s*stack|flutter|react|node|tech|support/.test(roleStr);
      }
      if (/floor\s*manager|clinic\s*manager|operations\s*manager|manager/.test(posLower)) {
        return /manager|operations|admin|incharge|head|lead/.test(roleStr);
      }

      // Generic fallback: require role/department keyword overlap
      const tokens = posLower.split(/\s+/).filter(t => t.length > 2);
      return tokens.length === 0 || tokens.some(t => roleStr.includes(t));
    };

    // Extract explicit minimum experience from HR requirements query (e.g. "3+ yrs", "5 years", "min 4 yr")
    const expReqMatch = String(query || '').match(/(?:min(?:imum)?\s*)?(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/i);
    const minExpFromQuery = expReqMatch ? Number(expReqMatch[1]) : 0;

    // Enforce seniority experience thresholds aligned with the portal's designation rules
    let minExpForRole = 0;
    if (/consulting\s*doctor|senior\s*consulting|clinical\s*director/.test(posLower)) {
      minExpForRole = 5;
    } else if (/senior\s*treating|senior\s*physio/.test(posLower)) {
      minExpForRole = 3;
    }
    const effectiveMinExp = Math.max(minExpFromQuery, minExpForRole);

    const roleMatchedPool = pool.filter(r => {
      if (!matchesTargetRoleFamily(r)) return false;
      if (effectiveMinExp > 0 && (Number(r.yearsOfExperience) || 0) < effectiveMinExp) return false;
      return true;
    });

    if (roleMatchedPool.length === 0) {
      return res.json({
        success: true,
        engine: 'MPC Strict Filtration Engine',
        summary: `No candidates matched "${targetPosition}"${effectiveMinExp > 0 ? ` with ${effectiveMinExp}+ yrs experience` : ''}. Unrelated roles and under-experienced profiles were filtered out.`,
        matches: []
      });
    }

    const preScored = roleMatchedPool.map(r => {
      let score = (r.performanceRating || 3) * 10 + Math.min((r.yearsOfExperience || 0) * 4, 24);
      if (posLower && posLower !== 'all' && r.position.toLowerCase().includes(posLower)) score += 25;
      if (/consulting\s*doctor|senior/.test(posLower) && (r.yearsOfExperience || 0) >= 5) score += 20;
      if (r.rehireEligible === 'Recommended') score += 10;
      else if (r.rehireEligible === 'Do Not Rehire') score -= 40;
      const hay = `${r.name} ${r.position} ${r.department} ${(r.skills || []).join(' ')} ${r.notes || ''} ${r.previousCompany || ''}`.toLowerCase();
      for (const term of queryTerms) {
        if (hay.includes(term)) score += 8;
      }
      return { r, score };
    }).sort((a, b) => b.score - a.score).slice(0, 35);

    const compactProfiles = preScored.map(({ r }) => ({
      id: r.id,
      name: r.name,
      position: r.position,
      department: r.department,
      experienceYears: r.yearsOfExperience || 0,
      skills: r.skills || [],
      previousCompany: r.previousCompany || '',
      rehireEligible: r.rehireEligible,
      rating: r.performanceRating || 4,
      notes: (r.notes || '').slice(0, 200)
    }));

    const groqKey = process.env.GROQ_API_KEY?.trim();
    const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
    let engineUsed = 'MPC Talent Bank Ranker';
    let summaryText = '';
    let matches: Array<{ id: string; fitScore: number; shortSummary: string; matchReason: string }> = [];

    if (groqKey && groqKey.length > 10) {
      try {
        const prompt = `You are an HR Talent Acquisition AI helping HR find the best employees from their talent bank for joining an open position.
Target Position: ${targetPosition || 'Any suitable open role'}
HR Requirements: ${query || 'Best qualified, experienced, and rehire-ready profiles'}

STRICT RULE:
- ONLY include candidates from the list below who are genuinely qualified for "${targetPosition}".
- Never pad the list with unrelated departments (e.g. do NOT recommend Front Desk, Sales, Accountant, or IT candidates for a clinical/doctor/physiotherapist role).

Shortlisted Relevant Candidate Pool (${compactProfiles.length} matching from ${pool.length} total):
${JSON.stringify(compactProfiles, null, 2)}

Return ONLY valid JSON:
{
  "summary": "1-2 sentence executive recommendation naming the best employees to contact for joining",
  "matches": [
    {
      "id": "exact record id",
      "fitScore": 0-100 integer,
      "shortSummary": "Concise 1-2 sentence profile summary (role, experience, key skills, past company)",
      "matchReason": "1 short phrase why they fit this position"
    }
  ]
}
Sort matches by fitScore descending.`;

        const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: groqModel,
            messages: [
              { role: 'system', content: 'You rank talent bank employees and write concise HR profile summaries as valid JSON.' },
              { role: 'user', content: prompt }
            ],
            temperature: 0.15,
            response_format: { type: 'json_object' }
          })
        });

        if (resp.ok) {
          const data: any = await resp.json();
          const content = data?.choices?.[0]?.message?.content;
          if (content) {
            const parsed = JSON.parse(content);
            if (Array.isArray(parsed.matches)) {
              matches = parsed.matches;
              summaryText = parsed.summary || '';
              engineUsed = `Groq AI (${groqModel})`;
            }
          }
        }
      } catch (err: any) {
        console.warn('[Employee Bank AI Match] Groq fallback:', err?.message);
      }
    }

    if (matches.length === 0) {
      matches = preScored.slice(0, 25).map(({ r, score }) => ({
        id: r.id,
        fitScore: Math.min(98, Math.max(40, Math.round(score))),
        shortSummary: r.notes || `${r.position} with ${r.yearsOfExperience || 0} yrs experience${r.previousCompany ? ` at ${r.previousCompany}` : ''}. Key skills: ${(r.skills || []).slice(0, 3).join(', ')}.`,
        matchReason: `${r.yearsOfExperience || 0}y exp · ${r.rehireEligible} · ${(r.skills || []).slice(0, 2).join(', ')}`
      }));
      const top = preScored[0]?.r;
      summaryText = top
        ? `Evaluated ${pool.length} talent bank profiles. Top match for ${targetPosition || 'the role'}: ${top.name} (${top.position}, ${top.yearsOfExperience || 0} yrs exp).`
        : `Evaluated ${pool.length} profiles.`;
    }

    res.json({
      success: true,
      engine: engineUsed,
      totalEvaluated: pool.length,
      summary: summaryText,
      matches
    });
  } catch (err: any) {
    console.error('[Employee Bank AI Match] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to match employees' });
  }
});

export default router;
